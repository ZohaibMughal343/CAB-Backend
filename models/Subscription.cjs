const mongoose = require("mongoose");

const SubscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Stripe subscription status (e.g. active, canceled, incomplete)
    status: {
      type: String,
      enum: ["active", "canceled", "incomplete", "past_due", "unpaid", "trialing"],
      default: "incomplete",
      required: true,
    },

    // Stripe customer ID (e.g. cus_ABC123)
    customerId: {
      type: String,
      required: true,
    },

    // Stripe product ID (e.g. prod_ABC123)
    productId: {
      type: String,
      required: true,
    },

    // Stripe price ID (e.g. price_ABC123)
    priceId: {
      type: String,
      required: true,
    },

    // Optional: Plan name or slug for internal use
    plan: {
      type: String,
      enum: ["standard", "premium"],
      default: "standard",
    },

    // Billing period (from Stripe's `current_period_end`)
    currentPeriodEnd: {
      type: Date,
      required: true,
    },

    // Optional: Billing period start (useful for tracking)
    currentPeriodStart: {
      type: Date,
    },
  },
  { timestamps: true }
);

const Subscription = mongoose.model("Subscription", SubscriptionSchema);
module.exports = Subscription;
