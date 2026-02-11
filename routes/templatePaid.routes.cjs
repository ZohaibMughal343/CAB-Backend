const express = require('express');
const {
  createTemplate,
  getAllTemplatesByTemplateType,
  getTemplateById,
  updateTemplate,
  deleteTemplate,
} = require('../controller/template.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

const {
  generalLimiter,
  strictLimiter,
} = require('../middleware/expresslimit.cjs');
const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
const router = express.Router();
const multer = require('multer');

const upload = multer();
// Create new template
router.post(
  '/',
  strictLimiter,
  verifyToken,
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'json_file', maxCount: 1 },
  ]),
  MiddlewareValidator.validateTemplate(),
  asyncHandler(createTemplate)
);

// Get all templates
router.get('/', generalLimiter, asyncHandler(getAllTemplatesByTemplateType));

// Get single template by ID
router.get('/:id', generalLimiter, asyncHandler(getTemplateById));

// Update template
router.put(
  '/:id',
  strictLimiter,
  verifyToken,
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'json_file', maxCount: 1 },
  ]),
  MiddlewareValidator.validateTemplate(),
  asyncHandler(updateTemplate)
);

// Delete template
router.delete('/:id', strictLimiter, verifyToken, asyncHandler(deleteTemplate));

module.exports = router;
