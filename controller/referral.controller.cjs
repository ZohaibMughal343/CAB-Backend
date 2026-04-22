const ReferralCode = require('../models/ReferralCode.cjs');
const ReferralUsage = require('../models/ReferralUsage.cjs');
const { nanoid } = require('nanoid');
const { ApiError } = require('../errors/ApiError.cjs');

// ─────────────────────────────────────────────
// POST /api/v1/referral/generate
// Authenticated user generates their referral code
// If they already have one, returns the existing one
// ─────────────────────────────────────────────
exports.generateReferralCode = async (req, res, next) => {
    const userId = req.user._id;

    // Return existing code if already generated
    const existing = await ReferralCode.findOne({ userId });
    if (existing) {
        return res.status(200).json({
            success: true,
            message: 'Referral code already exists',
            data: {
                code: existing.code,
                discountValue: existing.discountValue,
                isActive: existing.isActive,
                usageCount: existing.usageCount,
                createdAt: existing.createdAt,
            },
        });
    }

    // Generate a new unique code e.g. "REF-AX9KPL2Q"
    const code = `REF-${nanoid(8).toUpperCase()}`;

    const referral = await ReferralCode.create({
        userId,
        code,
        discountType: "percentage",
        discountValue: 10,   // default flat discount — make this configurable later
        isActive: true,
    });

    res.status(201).json({
        success: true,
        message: 'Referral code generated successfully',
        data: {
            code: referral.code,
            discountValue: referral.discountValue,
            isActive: referral.isActive,
            usageCount: referral.usageCount,
            createdAt: referral.createdAt,
        },
    });
};

// ─────────────────────────────────────────────
// GET /api/v1/referral/my-code
// Returns the authenticated user's referral code
// ─────────────────────────────────────────────
exports.getMyReferralCode = async (req, res, next) => {
    const userId = req.user._id;

    const referral = await ReferralCode.findOne({ userId });
    if (!referral) {
        return res.status(404).json({
            success: false,
            message: 'No referral code found. Please generate one first.',
        });
    }

    res.status(200).json({
        success: true,
        data: {
            code: referral.code,
            discountValue: referral.discountValue,
            isActive: referral.isActive,
            usageCount: referral.usageCount,
            createdAt: referral.createdAt,
        },
    });
};

// ─────────────────────────────────────────────
// GET /api/v1/referral/validate/:code
// Public — validates a referral code and returns discount %
// Called from /design-preview page
// ─────────────────────────────────────────────
exports.validateReferralCode = async (req, res, next) => {
    const code = req.params.code?.trim().toUpperCase();

    if (!code) {
        return res.status(400).json({ success: false, message: 'Code is required' });
    }

    const referral = await ReferralCode.findOne({ code, isActive: true });

    if (!referral) {
        return res.status(404).json({
            success: false,
            valid: false,
            message: 'Invalid or expired referral code',
        });
    }

    res.status(200).json({
        success: true,
        valid: true,
        data: {
            code: referral.code,
            discountValue: referral.discountValue,
        },
    });
};

// ─────────────────────────────────────────────
// POST /api/v1/referral/record-usage
// Called internally after a successful order is placed
// Body: { code, orderId, discountAmount }
// ─────────────────────────────────────────────
exports.recordReferralUsage = async (req, res, next) => {
    const { code, orderId, discountAmount } = req.body;

    if (!code || !orderId) {
        return res.status(400).json({
            success: false,
            message: 'code and orderId are required',
        });
    }

    const referral = await ReferralCode.findOne({
        code: code.toUpperCase(),
        isActive: true,
    });

    if (!referral) {
        // Don't hard-fail — order already placed, just skip recording
        return res.status(200).json({
            success: false,
            message: 'Referral code not found or inactive — usage not recorded',
        });
    }

    // Prevent duplicate usage records for the same order
    const alreadyRecorded = await ReferralUsage.findOne({ orderId });
    if (alreadyRecorded) {
        return res.status(200).json({
            success: false,
            message: 'Usage already recorded for this order',
        });
    }

    await ReferralUsage.create({
        codeId: referral._id,
        referrerId: referral.userId,
        orderId,
        discountApplied: referral.discountValue,
        discountAmount: discountAmount ?? 0,
    });

    // Increment usage counter on the code
    await ReferralCode.updateOne(
        { _id: referral._id },
        { $inc: { usageCount: 1 } }
    );

    res.status(201).json({
        success: true,
        message: 'Referral usage recorded successfully',
    });
};

// ─────────────────────────────────────────────
// GET /api/v1/referral/stats
// Authenticated user sees their referral performance
// ─────────────────────────────────────────────
exports.getMyReferralStats = async (req, res, next) => {
    const userId = req.user._id;

    const referral = await ReferralCode.findOne({ userId });
    if (!referral) {
        return res.status(404).json({
            success: false,
            message: 'No referral code found',
        });
    }

    // Aggregate usage history
    const usages = await ReferralUsage.find({ codeId: referral._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();

    const totalDiscountGiven = usages.reduce(
        (sum, u) => sum + (u.discountAmount ?? 0),
        0
    );

    res.status(200).json({
        success: true,
        data: {
            code: referral.code,
            discountValue: referral.discountValue,
            isActive: referral.isActive,
            totalUses: referral.usageCount,
            totalDiscountGiven: totalDiscountGiven.toFixed(2),
            recentUsages: usages.map((u) => ({
                orderId: u.orderId,
                discountAmount: u.discountAmount,
                usedAt: u.createdAt,
            })),
        },
    });
};