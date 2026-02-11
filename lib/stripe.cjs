const Stripe = require('stripe');
const { secret } = require('../config/secret.cjs');

exports.stripe = new Stripe(secret.stripe_secret_key, {
  apiVersion: '2024-06-20',
  typescript: false,
});
