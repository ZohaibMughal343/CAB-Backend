const express = require('express');
const router = express.Router();
const userController = require('../controller/user.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');

//confirmEmail
router.get('/test', (req, res) => {
  res.json({
    message: 'ok 2',
  });
});
router.get('/confirmEmail/:token', asyncHandler(userController.confirmEmail));
// add a user
router.post(
  '/sign-up',
  MiddlewareValidator.validateUser(),
  asyncHandler(userController.registerUser)
);
router.post('/google-signup', asyncHandler(userController.googleUserSignup));
// login
router.post(
  '/sign-in',
  MiddlewareValidator.validateUser(),
  asyncHandler(userController.loginUser)
);
// me
router.get('/me', verifyToken, asyncHandler(userController.getMe));
//forget-password
router.patch(
  '/forget-password',
  MiddlewareValidator.validateUser(),
  asyncHandler(userController.forgetPassword)
);
// confirm-forget-password
router.patch(
  '/confirm-forget-password',
  MiddlewareValidator.validateUser(),
  asyncHandler(userController.confirmUserForgetPass)
);
// change password
router.patch(
  '/change-password',
  verifyToken,
  MiddlewareValidator.validateUser(),
  asyncHandler(userController.changePassword)
);
// change password
router.patch(
  '/update-user',
  verifyToken,
  // MiddlewareValidator.validateUser(),
  asyncHandler(userController.updateUser)
);

module.exports = router;
