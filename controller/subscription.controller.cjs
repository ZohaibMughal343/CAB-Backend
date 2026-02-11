const { stripe } = require('../lib/stripe.cjs');
const { secret } = require('../config/secret.cjs');
const Subscription = require('../models/Subscription.cjs'); // Get Current Subscription Controller

const currentSubscription = async (req, res, next) => {
  const subscription = await Subscription.findOne({
    userId: req.user._id,
  });

  if (!subscription) {
    return res.status(404).json({
      success: false,
      message: 'Subscription not found',
    });
  }

  res.status(200).json({
    success: true,
    data: subscription,
  });
};

const priceMap = {
  Monthly: secret.stripe_price_monthly,
  Yearly: secret.stripe_price_yearly,
  Lifetime: secret.stripe_price_life_time,
};

const createPaymentIntent = async (req, res, next) => {
  // const selectedPlan = req.body.plan;

  // const session = await stripe.checkout.sessions.create({
  //   success_url: `${process.env.NEXT_PUBLIC_APP_URL}?success=1`,
  //   cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}?canceled=1`,
  //   payment_method_types: ['card'],
  //   mode: 'subscription',
  //   billing_address_collection: 'auto',
  //   customer_email: req.user.email || '',
  //   line_items: [
  //     {
  //       price: priceMap[selectedPlan],
  //       quantity: 1,
  //     },
  //   ],
  //   metadata: {
  //     userId: req.user._id.toString(),
  //   },
  // });

  // const url = session.url;

  // if (!url) {
  //   return res.json({ error: 'Failed to create session' }, 400);
  // }

  // return res.json({ data: { url } });

  const { orderId, formData, items } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'No items provided' });
  }

  const lineItems = items.map((item) => ({
    price_data: {
      currency: 'usd', // Adjust if using another currency
      product_data: {
        name: item.name,
      },
      unit_amount: item.price, // Price in cents
    },
    quantity: item.quantity,
  }));

  const session = await stripe.checkout.sessions.create({
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}?success=1`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}?canceled=1`,
    payment_method_types: ['card'],
    mode: 'subscription',
    billing_address_collection: 'auto',
    customer_email: req.user.email || '',
    line_items: lineItems,
    metadata: {
      userId: req.user._id.toString(),
      orderId: req.body.orderId || '',
    },
  });

  const url = session.url;

  if (!url) {
    return res.status(400).json({ error: 'Failed to create session' }, 400);
  }

  return res.status(200).json({ data: { url } });
};

const stripeWebhook = async (req, res, next) => {
  let event;

  const signature = req.headers['stripe-signature'];
  const body = req.body; // ensure raw body is passed by middleware

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error('Webhook signature verification failed.', error.message);
    return res.status(400).json({ error: 'Invalid signature' });
  }

  const session = event.data.object;

  // Handle checkout.session.completed
  if (event.type === 'checkout.session.completed') {
    const subscription = await stripe.subscriptions.retrieve(
      session.subscription
    );

    if (!session?.metadata?.userId) {
      return c.json({ error: 'Missing user ID in metadata' }, 400);
    }

    await Subscription.create({
      status: subscription.status,
      userId: session.metadata.userId,
      subscriptionId: subscription.id,
      customerId: subscription.customer,
      productId: subscription.items.data[0].price.product,
      priceId: subscription.items.data[0].price.id,
      currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      // createdAt: new Date(),
      // updatedAt: new Date(),
    });
  }

  if (event.type === 'invoice.payment_succeeded') {
    const subscription = await stripe.subscriptions.retrieve(
      session.subscription
    );

    if (!session?.metadata?.userId) {
      return c.json({ error: 'Missing user ID in metadata' }, 400);
    }

    await Subscription.findOneAndUpdate(
      { subscriptionId: subscription.id }, // Find by Stripe subscription ID
      {
        status: subscription.status,
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        updatedAt: new Date(), // This is usually handled automatically with timestamps
      },
      { new: true } // Return the updated document
    );
  }

  return res.status(200).json({
    success: true,
    message: 'Webhook received successfully',
  });
};

module.exports = {
  currentSubscription,
  createPaymentIntent,
  stripeWebhook,
};
