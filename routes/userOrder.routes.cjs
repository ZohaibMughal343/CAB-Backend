const express = require('express');
const router = express.Router();
const userOrderController = require('../controller/userOrder.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

// get dashboard amount
router.get(
  '/dashboard-amount',
  verifyToken,
  asyncHandler(userOrderController.getDashboardAmount)
);

// get sales-report
router.get(
  '/sales-report',
  verifyToken,
  asyncHandler(userOrderController.getSalesReportByInterval)
);

// get sales-report
router.get(
  '/most-selling-category',
  verifyToken,
  asyncHandler(userOrderController.mostSellingCategory)
);

// get sales-report
router.get(
  '/dashboard-recent-order',
  verifyToken,
  asyncHandler(userOrderController.getDashboardRecentOrder)
);

//get all order by a user
router.get(
  '/order-by-user',
  verifyToken,
  asyncHandler(userOrderController.getOrderByUser)
);

//get a order by id
router.get(
  '/single-order/:id',
  verifyToken,
  asyncHandler(userOrderController.getOrderById)
);

module.exports = router;
