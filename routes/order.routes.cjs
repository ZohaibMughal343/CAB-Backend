const express = require('express');
const multer = require('multer');
const upload = multer();

const {
  paymentIntent,
  createOrder,
  getSingleOrder,
  updateOrderStatus,
  getOrders,
  getOrderCountByIntervalMonthly,
  getOrderCountByIntervalWeekly,
  getTotalSalesByIntervalWeekly,
  getTotalSalesByIntervalMonthly,
  createCheckoutSessionWeb,
  createCheckoutSessionPhp,
  getPresonalizedOrders,
} = require('../controller/order.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

//validator
const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
// router
const router = express.Router();

// get All Orders
router.get('/orders', verifyToken, asyncHandler(getOrders));

// get Presonalized Orders
router.get('/personalized-orders', verifyToken, asyncHandler(getPresonalizedOrders));

// Intervaley order counts
router.get(
  '/count-weekly-order',
  verifyToken,
  asyncHandler(getOrderCountByIntervalWeekly)
);
router.get(
  '/count-monthly-order',
  verifyToken,
  asyncHandler(getOrderCountByIntervalMonthly)
);
// Intervaley sale counts
router.get(
  '/count-weekly-sale',
  verifyToken,
  asyncHandler(getTotalSalesByIntervalWeekly)
);
router.get(
  '/count-monthly-sale',
  verifyToken,
  asyncHandler(getTotalSalesByIntervalMonthly)
);

// add a create payment intent
router.post(
  '/create-payment-intent',
  verifyToken,
  MiddlewareValidator.validateOrder(),
  asyncHandler(paymentIntent)
);

router.post(
  '/create',
  upload.single('image'),
  // verifyToken,
  asyncHandler(createOrder)
);

router.post(
  '/create-stripe-session',
  // verifyToken,
  asyncHandler(createCheckoutSessionWeb)
);

router.post(
  '/create-checkout-session',
  // verifyToken,
  asyncHandler(createCheckoutSessionPhp)
);

// single order
router.get('/:id', verifyToken, asyncHandler(getSingleOrder));

// update status
router.put(
  '/update-status/:id',
  verifyToken,
  MiddlewareValidator.validateOrderStatus(),
  asyncHandler(updateOrderStatus)
);

module.exports = router;
