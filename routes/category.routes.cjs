const express = require('express');
const {
  addCategory,
  getShowingCategory,
  addAllCategory,
  getAllCategory,
  deleteCategory,
  getSingleCategory,
  updateCategory,
} = require('../controller/category.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');
const router = express.Router();

//add a category
router.post(
  '/add',
  verifyToken,
  MiddlewareValidator.validateCategory(),
  asyncHandler(addCategory)
);
//add all category
router.post(
  '/add-all',
  verifyToken,
  MiddlewareValidator.validateCategory(),
  asyncHandler(addAllCategory)
);
//get only showing category
router.get('/show', asyncHandler(getShowingCategory));
//get all category
router.get('/all', asyncHandler(getAllCategory));
// delete category
router.delete('/delete/:id', verifyToken, asyncHandler(deleteCategory));
// get
router.get('/get/:id', verifyToken, asyncHandler(getSingleCategory));
// edit product
router.patch(
  '/edit/:id',
  verifyToken,
  MiddlewareValidator.validateCategory(),
  asyncHandler(updateCategory)
);

module.exports = router;
