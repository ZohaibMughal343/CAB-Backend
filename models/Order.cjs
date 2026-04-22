const mongoose = require('mongoose');
const AutoIncrement = require('mongoose-sequence')(mongoose);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    orderId: {
      type: String,
    },
    invoice: {
      type: Number,
      required: false,
    },
    cart: [
      {
        productId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
        },
        title: String,
        orderQuantity: Number,
        price: Number,
        originalPrice: Number,
        backType: String,
        size: String,
        productWidth: Number,
        productHeight: Number,
      },
    ],
    name: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
    },
    contact: {
      type: String,
      required: true,
    },
    city: {
      type: String,
      required: true,
    },
    country: {
      type: String,
      required: true,
    },
    zipCode: {
      type: String,
      required: true,
    },
    subTotal: {
      type: Number,
      required: true,
    },
    discount: {
      type: Number,
      required: true,
      default: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    image: {
      url: String,
      public_id: String,
    },
    status: {
      type: String,
      default: 'pending',
      enum: ['pending', 'processing', 'delivered', 'cancel'],
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      required: false,
    },
    shipment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shipment',
    },
    shippingCost: {
      type: Number,
      required: true,
    },
    shippingOption: {
      type: String,
      required: false,
    },
    paymentIntent: {
      type: Object,
      required: false,
    },
    paymentMethod: {
      type: String,
      required: true,
    },
    paymentStatus: {
      type: String,
      default: 'pending',
      enum: ['pending', 'success', 'failed'],
    },
  },
  {
    timestamps: true,
  }
);

// TTL index to auto-delete pending orders after 24 hours
orderSchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 0,
    partialFilterExpression: {
      paymentStatus: 'pending',
    },
  }
);

const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);
module.exports = Order;
