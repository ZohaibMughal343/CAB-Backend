const express = require('express');

const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
const multer = require('multer');
const {
  getElements,
  uploadElement,
  deleteElement,
  updateElement,
  getSingleElement,
} = require('../controller/elements.controller.cjs');
const {
  generalLimiter,
  strictLimiter,

} = require('../middleware/expresslimit.cjs');
const upload = multer();
const router = express.Router();
router.get('/all-elements', generalLimiter, asyncHandler(getElements));
router.get('/single-element/:id', asyncHandler(getSingleElement));
router.post(
  '/upload-element',
  strictLimiter,
  verifyToken,
  MiddlewareValidator.validateElement(),
  upload.single('element'),
  asyncHandler(uploadElement)
);
router.put(
  '/update-element/:id',
  strictLimiter,
  verifyToken,
  MiddlewareValidator.validateElement(),
  upload.single('element'),
  asyncHandler(updateElement)
);
router.delete(
  '/delete-element/:id',
  strictLimiter,
  verifyToken,
  asyncHandler(deleteElement)
);

module.exports = router;
