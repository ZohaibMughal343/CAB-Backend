const express = require('express');
const router = express.Router();
const {
  createTemplateCategory,
  getAllTemplateCategories,
  getTemplateCategory,
  updateTemplateCategory,
  deleteTemplateCategory,
} = require('../controller/templateCategory.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
const {
  generalLimiter,
  strictLimiter,
} = require('../middleware/expresslimit.cjs');

// Template category routes
router.post(
  '/',
  strictLimiter,
  verifyToken,
  MiddlewareValidator.validateTemplateCatagory(),
  asyncHandler(createTemplateCategory)
);
router.get('/', generalLimiter, asyncHandler(getAllTemplateCategories));
router.get('/:id', generalLimiter, asyncHandler(getTemplateCategory));
router.put(
  '/:id',
  strictLimiter,
  verifyToken,
  MiddlewareValidator.validateTemplateCatagory(),
  asyncHandler(updateTemplateCategory)
);
router.delete(
  '/:id',
  strictLimiter,
  verifyToken,
  asyncHandler(deleteTemplateCategory)
);

module.exports = router;
