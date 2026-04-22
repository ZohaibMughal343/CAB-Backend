const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/verifyToken.cjs');
const {
    generateReferralCode,
    getMyReferralCode,
    validateReferralCode,
    recordReferralUsage,
    getMyReferralStats,
} = require('../controller/referral.controller.cjs');

// Authenticated routes
router.post('/generate', verifyToken, generateReferralCode);
router.get('/my-code', verifyToken, getMyReferralCode);
router.get('/stats', verifyToken, getMyReferralStats);

// Public routes (guests can use these)
router.get('/validate/:code', validateReferralCode);

// Internal route — called after order is created
router.post('/record-usage', recordReferralUsage);

module.exports = router;