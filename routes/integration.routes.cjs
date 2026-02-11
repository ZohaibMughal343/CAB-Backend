const express = require('express');
const router = express.Router();
const integrationController = require('../controller/integration.controller.cjs');
const zohoController = require('../controller/zoho.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');
const {
  generalLimiter,
  strictLimiter,
} = require('../middleware/expresslimit.cjs');

router.get(
  '/',
  generalLimiter,
  asyncHandler(integrationController.getAllApiKeys)
);
router.post(
  '/',
  strictLimiter,
  verifyToken,
  asyncHandler(integrationController.createApiKey)
);
router.patch(
  '/:id',
  strictLimiter,
  verifyToken,
  asyncHandler(integrationController.updateApiKey)
);
router.delete(
  '/:id',
  strictLimiter,
  verifyToken,
  asyncHandler(integrationController.deleteApiKey)
);

router.post(
  '/zoho/sales-orders',
  strictLimiter,
  asyncHandler(zohoController.sendOrderToZoho)
);

module.exports = router;
