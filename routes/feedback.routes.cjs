const express = require('express');
const router = express.Router();
const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
const {
  strictLimiter,
  generalLimiter,
} = require('../middleware/expresslimit.cjs');
const {
  createFeedback,
  getAllFeedback,
  deleteFeedbackUniqueID,
} = require('../controller/feedback.controller.cjs');

router.post(
  '/',
  strictLimiter,
  MiddlewareValidator.validateFeedback(),
  createFeedback
);

router.get(
  '/',
  generalLimiter,
  MiddlewareValidator.validateFeedbackQuery(),
  getAllFeedback
);

router.delete(
  '/:id',
  generalLimiter,
  MiddlewareValidator.validateFeedbackQuery(),
  deleteFeedbackUniqueID
);

module.exports = router;
