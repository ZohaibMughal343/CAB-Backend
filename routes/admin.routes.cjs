const express = require('express');
const multer = require('multer');
const router = express.Router();

const upload = multer();
const {
  registerAdmin,
  loginAdmin,
  updateStaff,
  changePassword,
  addStaff,
  getAllStaff,
  deleteStaff,
  getStaffById,
  forgetPassword,
  confirmAdminEmail,
  confirmAdminForgetPass,
  googleAdminSignup,
} = require('../controller/admin.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
const {
  generalLimiter,
  strictLimiter,
} = require('../middleware/expresslimit.cjs');

//register a staff
router.post(
  '/register',
  strictLimiter,
  MiddlewareValidator.validateAdmin(),
  asyncHandler(registerAdmin)
);
// signup with google
router.post('/google-signup', strictLimiter, googleAdminSignup);
//login a admin
router.post(
  '/login',
  strictLimiter,
  MiddlewareValidator.validateAdmin(),
  asyncHandler(loginAdmin)
);

//login a admin
router.patch(
  '/change-password',
  strictLimiter,
  MiddlewareValidator.validateAdmin(),
  verifyToken,
  asyncHandler(changePassword)
);

//login a admin
router.post(
  '/add',
  strictLimiter,
  MiddlewareValidator.validateAdmin(),
  verifyToken,
  asyncHandler(addStaff)
);

//login a admin
router.get(
  '/all',
  generalLimiter,
  MiddlewareValidator.validateAdmin(),
  verifyToken,
  asyncHandler(getAllStaff)
);

//forget-password
router.patch(
  '/forget-password',
  strictLimiter,
  MiddlewareValidator.validateAdmin(),
  asyncHandler(forgetPassword)
);

//forget-password
router.patch(
  '/confirm-forget-password',
  strictLimiter,
  MiddlewareValidator.validateAdmin(),
  asyncHandler(confirmAdminForgetPass)
);

//get a staff
router.get('/get/:id', generalLimiter, verifyToken, getStaffById);

// update a staff
router.put(
  '/update-stuff/:id',
  strictLimiter,
  verifyToken,
  upload.single('image'),
  MiddlewareValidator.validateAdmin(),
  asyncHandler(updateStaff)
);

//update staf status
// router.put("/update-status/:id", updatedStatus);

//delete a staff
router.delete('/:id', strictLimiter, verifyToken, asyncHandler(deleteStaff));

module.exports = router;
