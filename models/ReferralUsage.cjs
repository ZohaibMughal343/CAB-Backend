const mongoose = require('mongoose');

const referralUsageSchema = new mongoose.Schema(
    {
        codeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'ReferralCode',
            required: true,
        },
        referrerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order',
            default: null,
        },
        discountApplied: {
            type: Number,
            required: true,
        },
        discountAmount: {
            type: Number,
            required: true,
        },
    },
    { timestamps: true }
);

// Index for analytics — "how many times was this code used?"
referralUsageSchema.index({ codeId: 1 });
// Index for "show me all referrals made by this user"
referralUsageSchema.index({ referrerId: 1 });

module.exports = mongoose.model('ReferralUsage', referralUsageSchema);