const express = require('express');
const subscriptionController = require('../controller/subscription.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

// router
const router = express.Router();

router.get(
  '/current',
  verifyToken,
  asyncHandler(subscriptionController.currentSubscription)
);
// router.post(
//   '/checkout',
//   verifyToken,
//   asyncHandler(subscriptionController.createPaymentIntent)
// );

router.post(
  '/create-stripe-session',
  verifyToken,
  asyncHandler(subscriptionController.createPaymentIntent)
);

module.exports = router;
