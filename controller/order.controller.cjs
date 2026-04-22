const { sendOrderConfirmationEmail } = require('../helpers/sendEmail.helper.cjs');
const { reportTransaction } = require('../controller/referral.controller.cjs');
const shipmentConfig = require('../config/shipment.cjs');
const { ApiError } = require('../errors/ApiError.cjs');
const { secret } = require('../config/secret.cjs');
const Order = require('../models/Order.cjs');
const Product = require('../models/Product.cjs');
const Shipment = require('../models/Shipment.cjs');

// const inventoryService = require('../services/inventory.service.cjs');
const shipperService = require('../services/shipper.service.cjs');
const orderServices = require('../services/order.service.cjs');
const zohoService = require('../services/zoho.service.cjs');

const stripe = require('stripe')(secret.stripe_secret_key);
const utc = require('dayjs/plugin/utc');
const dayjs = require('dayjs');
dayjs.extend(utc);

async function parseAndPreparePayload(rawBody, file) {
  const orderItems = { ...rawBody };

  if (orderItems.cart && typeof orderItems.cart === 'string') {
    try {
      orderItems.cart = JSON.parse(orderItems.cart);
    } catch (e) {
      throw new ApiError(400, 'Invalid cart JSON');
    }
  }

  if (file?.buffer) {
    const imageResult = await orderServices.cloudinaryImageUpload(file.buffer);
    orderItems.image = {
      url: imageResult.url,
      public_id: imageResult.public_id,
    };
  }

  return orderItems;
}

async function validateProducts(orderItems) {
  if (orderItems.productId) {
    const productExists = await Product.findById(orderItems.productId);
    if (!productExists) {
      throw new ApiError(400, 'Invalid product ID');
    }
  }

  if (Array.isArray(orderItems.orderedItems)) {
    for (const item of orderItems.orderedItems) {
      const productExists = await Product.findById(item.productId);
      if (!productExists) {
        throw new ApiError(400, `Invalid product ID: ${item.productId}`);
      }
    }
  }
}

function buildParcelFromOrderedItems(orderedItemsJson) {
  if (!orderedItemsJson) return null;

  let orderedItems;
  try {
    orderedItems = JSON.parse(orderedItemsJson);
  } catch (e) {
    throw new ApiError(400, 'Invalid orderedItems JSON');
  }

  if (!orderedItems) return null;

  try {
    const derived = shipperService.buildParcelFromItems(orderedItems);
    return derived.parcel;
  } catch (err) {
    throw new ApiError(400, err.message);
  }
}

async function createOrUpdateOrder(orderItems) {
  if (orderItems.orderId) {
    const existingOrder = await Order.findOne({
      orderId: orderItems.orderId,
    });

    if (existingOrder) {
      const updatedOrder = await Order.findOneAndUpdate(
        { orderId: orderItems.orderId },
        orderItems,
        { new: true }
      );
      return { saved: updatedOrder, isUpdate: true };
    }
  }

  await validateProducts(orderItems);
  const orderLines = orderServices.getOrderLines(orderItems);
  // await inventoryService.validateStock(orderLines);

  orderItems.orderId = `ORD-${orderItems.orderId}`;

  const parcelInput = buildParcelFromOrderedItems(orderItems.orderedItems);

  const order = new Order(orderItems);
  await order.save();

  await createPendingShipmentIfApplicable(order, orderItems, parcelInput);

  return { saved: order, isUpdate: false };
}

async function createPendingShipmentIfApplicable(
  order,
  orderItems,
  parcelInput
) {
  let selectedRate = null;
  if (orderItems.shipment_rate) {
    try {
      selectedRate =
        typeof orderItems.shipment_rate === 'string'
          ? JSON.parse(orderItems.shipment_rate)
          : orderItems.shipment_rate;
    } catch (parseErr) {
      console.warn(
        '[OrderCreation] Failed to parse shipment_rate JSON:',
        parseErr.message
      );
      return;
    }
  }

  if (!selectedRate || !orderItems.shipment_id || !parcelInput) {
    console.warn(
      '[OrderCreation] Skipping shipment creation: missing selected rate, shipment id, or parcel'
    );
    return;
  }

  try {
    const fromAddress = shipmentConfig.from_address;
    const shipment = new Shipment({
      order: order._id,
      status: 'pending_label',
      to_address: {
        name: order.name,
        street1: order.address,
        city: order.city,
        state: order.state || 'CA',
        zip: order.zipCode,
        country: order.country,
        email: order.email,
        phone: order.contact,
      },
      from_address: {
        street1: fromAddress.street1,
        street2: fromAddress.street2,
        city: fromAddress.city,
        state: fromAddress.state,
        zip: fromAddress.zip,
        country: fromAddress.country,
        company: fromAddress.company,
        phone: fromAddress.phone,
      },
      parcels: [{ ...parcelInput }],
      selected_rate: {
        rate_id: selectedRate.rate_id,
        carrier: selectedRate.carrier,
        service: selectedRate.service,
        shipment_cost: selectedRate.rate,
        currency: selectedRate.currency,
      },
      easypost_shipment_id: orderItems.shipment_id,
      tracking_number: null,
      label_url: null,
    });

    await shipment.save();
    order.shipment = shipment._id;
    await order.save();
  } catch (error) {
    console.error(
      '[OrderCreation] Failed to create pending shipment:',
      error.message
    );
  }
}

// create-payment-intent
module.exports.paymentIntent = async (req, res) => {
  const product = req.body;
  const price = Number(product.price);
  const amount = price * 100;
  // Create a PaymentIntent with the order amount and currency
  const paymentIntent = await stripe.paymentIntents.create({
    currency: 'usd',
    amount: amount,
    payment_method_types: ['card'],
  });
  res.send({
    clientSecret: paymentIntent.client_secret,
  });
};

// addOrder
module.exports.createOrder = async (req, res) => {
  const orderItems = await parseAndPreparePayload(req.body, req.file);

  const { saved, isUpdate } = await createOrUpdateOrder(orderItems);

  if (isUpdate) {
    return res.status(200).send({ success: true, message: 'Order updated successfully', order: saved });
  }

  zohoService.synchronizeOrderToZoho(orderItems);

  res.status(200).send({ success: true, message: 'Order added successfully', order: saved });
};
module.exports.createCheckoutSessionWeb = async (req, res) => {
  const rawOrderId = req.body.orderId;
  if (!rawOrderId) {
    throw new ApiError(400, 'orderId is required to create checkout session');
  }
  const orderId = String(rawOrderId).startsWith('ORD-') ? rawOrderId : `ORD-${rawOrderId}`;

  const order = await Order.findOne({ orderId }).exec();
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  // await inventoryService.validateStockForOrder(order);

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'payment',
    // customer_email: req.user.email || '',
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: {
            name: req.body.items[0].name,
          },
          unit_amount: Math.round(Number(req.body.items[0].totalPrice)), // Stripe expects integer (cents)
        },
        quantity: 1, // Since totalPrice covers the full amount
      },
    ],
    metadata: { orderId },
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/success`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/checkout`,
  });

  const url = session.url;

  if (!url) {
    throw new ApiError(400, 'Failed to create Stripe checkout session');
  }

  return res.json({ url });
};
module.exports.createCheckoutSessionPhp = async (req, res) => {
  const rawOrderId = req.body.orderId;
  if (!rawOrderId) {
    throw new ApiError(400, 'orderId is required to create checkout session');
  }
  const orderId = String(rawOrderId).startsWith('ORD-') ? rawOrderId : `ORD-${rawOrderId}`;

  const order = await Order.findOne({ orderId }).exec();
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  // await inventoryService.validateStockForOrder(order);

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'payment',
    // customer_email: req.user.email || '',
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: {
            name: req.body.items[0].name,
          },
          unit_amount: Math.round(Number(req.body.items[0].totalPrice)), // Stripe expects integer (cents)
        },
        quantity: 1, // Since totalPrice covers the full amount
      },
    ],
    metadata: { orderId },
    success_url: `https://createabutton.com?success=true`,
    cancel_url: `https://createabutton.com?success=false`,
  });

  const url = session.url;

  if (!url) {
    throw new ApiError(400, 'Failed to create Stripe checkout session');
  }

  return res.json({ url });
};
module.exports.stripeWebhook = async (req, res) => {
  const signature = req.headers['stripe-signature'];
  const endpointSecret = secret.stripe_webhook_secret;

  let event;

  // Step 1: Verify the event
  try {
    const rawBody = req.rawBody || req.body; // Ensure raw body middleware is used
    event = stripe.webhooks.constructEvent(rawBody, signature, endpointSecret);
  } catch (err) {
    console.error('[Webhook] Signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Step 2: Route event types
  switch (event.type) {
    case 'checkout.session.completed':
      await handleCheckoutSessionCompleted(event.data.object);
      break;
    case 'checkout.session.expired':
      await handleCheckoutSessionExpired(event.data.object);
      break;

    // Add more case blocks for other event types here
    default:
      console.log(`[Webhook] Unhandled event type: ${event.type}`);
  }

  // Step 3: Acknowledge receipt
  res.status(200).json({ received: true });
};
async function handleCheckoutSessionCompleted(session) {
  const order_id = session.metadata?.orderId;

  if (!order_id) {
    console.warn('[Webhook] Missing orderId in session metadata');
    return;
  }

  try {
    const order = await Order.findOne({ orderId: order_id })
      .populate('shipment')
      .exec();

    if (!order) {
      console.warn(`[Webhook] Order not found: orderId=${order_id}`);
      return;
    }

    // Update order payment status
    const updatedOrder = await Order.findByIdAndUpdate(
      order._id,
      {
        paymentStatus: 'success',
        status: 'processing',
        paymentIntent: session.payment_intent,
      },
      { new: true }
    );

    await reportTransaction({
      amountInCents: intent.amount_received,
      chargeId: intent.latest_charge,
      promotionCode: intent.metadata?.promotion_code ?? null,
      productName: intent.metadata?.product_name ?? null,
    });

    // 8️⃣ Send confirmation email (non-blocking)
    await sendOrderConfirmationEmail({
      email: order.email,
      subject: 'Order Confirmation - Create A Button',
      order: order,
      status: 'success',
    });

    console.log('[Webhook] Order updated successfully:', {
      orderId: updatedOrder.orderId,
      paymentIntent: updatedOrder.paymentIntent,
    });
  } catch (err) {
    console.error('[Webhook] Failed to update order:', err);
    // Don't throw: ensure webhook returns 200 to avoid retries
  }
}
async function handleCheckoutSessionExpired(session) {
  const order_id = session.metadata?.orderId;

  if (!order_id) {
    console.warn('[Webhook] Missing orderId in session metadata');
    return;
  }

  try {
    await Order.findOneAndDelete({ orderId: order_id });
  } catch (err) {
    console.error('[Webhook] Failed to update order:', err);
    // Don't throw: ensure webhook returns 200 to avoid retries
  }
}

// get single order
module.exports.getSingleOrder = async (req, res, next) => {
  const orderItem = await Order.findById(req.params.id).populate('user');
  res.status(200).json(orderItem);
};
// update order status
module.exports.updateOrderStatus = async (req, res, next) => {
  const newStatus = req.body.status;
  await Order.updateOne(
    {
      _id: req.params.id,
    },
    {
      $set: {
        status: newStatus,
      },
    },
    { new: true }
  );
  res.status(200).json({
    success: true,
    message: 'Status updated successfully',
  });
};

// get all orders
module.exports.getOrders = async (req, res, next) => {
  const orderItems = await Order.find({})
    .sort({ createdAt: -1 })
    .populate('user');
  res.status(200).json({
    success: true,
    data: orderItems,
  });
};

// get personalized orders for user
module.exports.getPresonalizedOrders = async (req, res, next) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.max(parseInt(req.query.limit) || 10, 1);
  const skip = (page - 1) * limit;

  // Count total orders for the logged-in user
  const totalItems = await Order.countDocuments({ user: req.user._id });
  const totalPages = Math.ceil(totalItems / limit);

  // Fetch paginated orders
  const orderItems = await Order.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('user');

  res.status(200).json({
    success: true,
    data: orderItems,
    pagination: {
      currentPage: page,
      totalPages,
      totalItems,
      limit,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  });
};

module.exports.getOrderCountByIntervalWeekly = async (req, res, next) => {
  // Calculate date range: today to 7 days ago
  const end = dayjs().utc().endOf('day'); // Today, end of day
  const start = dayjs().utc().subtract(6, 'days').startOf('day'); // 7 days ago, start of day
  console.log(
    'Query date range (UTC):',
    start.format('YYYY-MM-DD'),
    'to',
    end.format('YYYY-MM-DD')
  );

  // Aggregate orders by day
  const orders = await Order.aggregate([
    {
      $match: {
        createdAt: {
          $gte: start.toDate(),
          $lte: end.toDate(),
        },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
      },
    },
    {
      $sort: { _id: -1 }, // Sort by date descending (most recent first)
    },
  ]);

  console.log('Aggregated orders:', orders);

  // Initialize result array for 7 days: [today, today-1, ..., today-6]
  const result = Array(7).fill(0);
  const today = dayjs().utc().format('YYYY-MM-DD');

  // Map aggregation results to the correct day
  orders.forEach((order) => {
    const orderDate = dayjs(order._id).utc();
    const daysDiff = dayjs(today).diff(orderDate, 'day');
    if (daysDiff >= 0 && daysDiff < 7) {
      result[daysDiff] = order.count;
    }
  });

  // Return the result
  res.status(200).json({
    success: true,
    weekStart: start.format('YYYY-MM-DD'),
    weekEnd: end.format('YYYY-MM-DD'),
    orders: result,
  });
};
module.exports.getOrderCountByIntervalMonthly = async (req, res, next) => {
  // Calculate date range: today to 7 days ago
  const end = dayjs().utc().endOf('day'); // Today, end of day
  const start = dayjs().utc().subtract(29, 'days').startOf('day'); // 7 days ago, start of day
  console.log(
    'Query date range (UTC):',
    start.format('YYYY-MM-DD'),
    'to',
    end.format('YYYY-MM-DD')
  );

  // Aggregate orders by day
  const orders = await Order.aggregate([
    {
      $match: {
        createdAt: {
          $gte: start.toDate(),
          $lte: end.toDate(),
        },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
      },
    },
    {
      $sort: { _id: -1 }, // Sort by date descending (most recent first)
    },
  ]);

  // console.log("Aggregated orders:", orders);

  // Initialize result array for 7 days: [today, today-1, ..., today-6]
  const result = Array(30).fill(0);
  const today = dayjs().utc().format('YYYY-MM-DD');

  // Map aggregation results to the correct day
  orders.forEach((order) => {
    const orderDate = dayjs(order._id).utc();
    const daysDiff = dayjs(today).diff(orderDate, 'day');
    if (daysDiff >= 0 && daysDiff < 30) {
      result[daysDiff] = order.count;
    }
  });

  // Return the result
  res.status(200).json({
    success: true,
    weekStart: start.format('YYYY-MM-DD'),
    weekEnd: end.format('YYYY-MM-DD'),
    orders: result,
  });
};
module.exports.getTotalSalesByIntervalWeekly = async (req, res, next) => {
  // Calculate date range: today to 7 days ago
  const end = dayjs().utc().endOf('day'); // Today, end of day
  const start = dayjs().utc().subtract(6, 'days').startOf('day'); // 7 days ago, start of day
  console.log(
    'Query date range (UTC):',
    start.format('YYYY-MM-DD'),
    'to',
    end.format('YYYY-MM-DD')
  );

  // Aggregate total sales by day
  const sales = await Order.aggregate([
    {
      $match: {
        createdAt: {
          $gte: start.toDate(),
          $lte: end.toDate(),
        },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        totalSales: { $sum: '$totalAmount' }, // Sum the totalAmount field
      },
    },
    {
      $sort: { _id: -1 }, // Sort by date descending (most recent first)
    },
  ]);

  console.log('Aggregated sales:', sales);

  // Initialize result array for 7 days: [today, today-1, ..., today-6]
  const result = Array(7).fill(0);
  const today = dayjs().utc().format('YYYY-MM-DD');

  // Map aggregation results to the correct day
  sales.forEach((sale) => {
    const saleDate = dayjs(sale._id).utc();
    const daysDiff = dayjs(today).diff(saleDate, 'day');
    if (daysDiff >= 0 && daysDiff < 7) {
      result[daysDiff] = sale.totalSales;
    }
  });

  // Return the result
  res.status(200).json({
    success: true,
    weekStart: start.format('YYYY-MM-DD'),
    weekEnd: end.format('YYYY-MM-DD'),
    totalSales: result, // Array of total sales for each day
  });
};
module.exports.getTotalSalesByIntervalMonthly = async (req, res, next) => {
  // Calculate date range: today to 30 days ago
  const end = dayjs().utc().endOf('day'); // Today, end of day
  const start = dayjs().utc().subtract(29, 'days').startOf('day'); // 7 days ago, start of day
  console.log(
    'Query date range (UTC):',
    start.format('YYYY-MM-DD'),
    'to',
    end.format('YYYY-MM-DD')
  );

  // Aggregate total sales by day
  const sales = await Order.aggregate([
    {
      $match: {
        createdAt: {
          $gte: start.toDate(),
          $lte: end.toDate(),
        },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        totalSales: { $sum: '$totalAmount' }, // Sum the totalAmount field
      },
    },
    {
      $sort: { _id: -1 }, // Sort by date descending (most recent first)
    },
  ]);

  console.log('Aggregated sales:', sales);
  const result = Array(30).fill(0);
  const today = dayjs().utc().format('YYYY-MM-DD');

  // Map aggregation results to the correct day
  sales.forEach((sale) => {
    const saleDate = dayjs(sale._id).utc();
    const daysDiff = dayjs(today).diff(saleDate, 'day');
    if (daysDiff >= 0 && daysDiff < 30) {
      result[daysDiff] = sale.totalSales;
    }
  });

  // Return the result
  res.status(200).json({
    success: true,
    monthStart: start.format('YYYY-MM-DD'),
    monthEnd: end.format('YYYY-MM-DD'),
    totalSales: result, // Array of total sales for each day
  });
};
