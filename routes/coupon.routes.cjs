const express = require('express');
const router = express.Router();
const {
  addCoupon,
  addAllCoupon,
  getAllCoupons,
  getCouponById,
  updateCoupon,
  deleteCoupon,
} = require('../controller/coupon.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
//add a coupon
router.post(
  '/add',
  verifyToken,
  MiddlewareValidator.validateCoupon(),
  addCoupon
);

//add multiple coupon
router.post(
  '/all',
  verifyToken,
  MiddlewareValidator.validateCoupon(),
  addAllCoupon
);

//get all coupons
router.get('/', verifyToken, getAllCoupons);

//get a coupon
router.get('/:id', verifyToken, getCouponById);

//update a coupon
router.patch(
  '/:id',
  verifyToken,
  MiddlewareValidator.validateCoupon(),
  updateCoupon
);

//delete a coupon
router.delete('/:id', verifyToken, deleteCoupon);

module.exports = router;
