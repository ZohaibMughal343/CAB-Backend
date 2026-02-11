const express = require('express');
const {
  uploadImages,
  getImages,
  updateImage,
  deleteImage,
  getSingleImage,
} = require('../controller/imageGallary.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');
const multer = require('multer');
const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
const {
  generalLimiter,
  strictLimiter,
} = require('../middleware/expresslimit.cjs');
const upload = multer();
const router = express.Router();
router.get('/all-images', generalLimiter, asyncHandler(getImages));
router.post(
  '/upload-gallary-image',
  strictLimiter,
  verifyToken,
  MiddlewareValidator.validateImage(),
  upload.single('image'),
  asyncHandler(uploadImages)
);
router.put(
  '/update-image/:id',
  strictLimiter,
  verifyToken,
  MiddlewareValidator.validateImage(),
  upload.single('image'),
  asyncHandler(updateImage)
);
router.delete(
  '/delete-image/:id',
  strictLimiter,
  verifyToken,
  asyncHandler(deleteImage)
);
router.get('/get/:id', verifyToken, asyncHandler(getSingleImage));

module.exports = router;
