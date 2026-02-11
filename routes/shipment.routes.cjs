const express = require('express');
const router = express.Router();

const {
    createAndPurchaseLabel,
    getShipmentByOrderId,
    getShipmentRateDetails,
    purchaseLabelForShipment
} = require('../controller/shipment.controller.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

// Regular routes
router.post("/rate", asyncHandler(getShipmentRateDetails))
router.get("/:orderId", asyncHandler(getShipmentByOrderId))
router.get("/:shipmentId/purchase/:rateId", asyncHandler(purchaseLabelForShipment))
router.post("/", asyncHandler(createAndPurchaseLabel))

module.exports = router;
