const express = require('express');
const multer = require('multer');
const {
  uploadFont,
  getFont,
  updateFont,
  deleteFont,
  getSingleFont,
} = require('../controller/fonts.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');
const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
const {
  generalLimiter,
  strictLimiter,
} = require('../middleware/expresslimit.cjs');

const upload = multer({
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (!file.originalname.match(/\.ttf$/i)) {
      cb(new Error('File must be a .ttf font'));
    } else {
      cb(null, true);
    }
  },
});

const router = express.Router();
router.get('/all-fonts', generalLimiter, getFont);
router.post(
  '/upload-font',
  strictLimiter,
  verifyToken,
  MiddlewareValidator.validateFont(),
  upload.single('font'),
  asyncHandler(uploadFont)
);
router.put(
  '/update-font/:id',
  strictLimiter,
  verifyToken,
  MiddlewareValidator.validateFont(),
  upload.single('font'),
  asyncHandler(updateFont)
);
router.delete(
  '/delete-font/:id',
  strictLimiter,
  verifyToken,
  asyncHandler(deleteFont)
);
router.get('/get-single-font/:id', generalLimiter, asyncHandler(getSingleFont));

module.exports = router;
