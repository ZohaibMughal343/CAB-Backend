const express = require('express');
const router = express.Router();
const {
  createElementCategory,
  getAllElementCategories,
  getElementCategory,
  updateElementCategory,
  deleteElementCategory,
} = require('../controller/elementCategory.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
const {
  generalLimiter,
  strictLimiter,
} = require('../middleware/expresslimit.cjs');

// Element category routes
router.post(
  '/',
  strictLimiter,
  verifyToken,
  MiddlewareValidator.validateElementCatagory(),
  asyncHandler(createElementCategory)
);
router.get('/', generalLimiter, asyncHandler(getAllElementCategories));
router.get('/:id', generalLimiter, asyncHandler(getElementCategory));
router.put(
  '/:id',
  strictLimiter,
  verifyToken,
  MiddlewareValidator.validateElementCatagory(),
  asyncHandler(updateElementCategory)
);
router.delete(
  '/:id',
  strictLimiter,
  verifyToken,
  asyncHandler(deleteElementCategory)
);

module.exports = router;
