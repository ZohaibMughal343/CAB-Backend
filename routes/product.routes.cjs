const express = require('express');
const multer = require('multer');
const {
  addProduct,
  addAllProducts,
  getShowingProducts,
  getDiscountProduct,
  getSingleProduct,
  getRelatedProducts,
  getAllProducts,
  deleteProduct,
  updateProduct,
  getProductByElement,
  getPriceCalculation,
} = require('../controller/product.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
// router
const upload = multer();
const router = express.Router();

// add a products
router.post(
  '/add',
  verifyToken,
  upload.single('image'),
  MiddlewareValidator.validateProduct(),
  asyncHandler(addProduct)
);
// add all products
router.post(
  '/add-all',
  verifyToken,
  MiddlewareValidator.validateProduct(),
  asyncHandler(addAllProducts)
);
// get all products
router.get('/all', asyncHandler(getAllProducts));
// get showing products
router.get('/show', asyncHandler(getShowingProducts));
// get discount products
router.get('/discount', asyncHandler(getDiscountProduct));
router.get('/relatedProduct', asyncHandler(getRelatedProducts));
router.get('/', asyncHandler(getProductByElement));
router.get('/:id', asyncHandler(getSingleProduct));
// delete product
router.delete('/:id', verifyToken, asyncHandler(deleteProduct));
// get Single Product
router.put(
  '/edit-product/:id',
  verifyToken,
  upload.single('image'),
  MiddlewareValidator.validateProduct(),
  asyncHandler(updateProduct)
);
router.post('/calculate-pricing', asyncHandler(getPriceCalculation));

module.exports = router;
