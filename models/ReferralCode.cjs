const mongoose = require('mongoose');
const { DISCOUNT_TYPES } = require('../constants/index.cjs');

const referralCodeSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        code: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true,
        },
        discountType: {
            type: String,
            required: true,
            enum: Object.values(DISCOUNT_TYPES),
            default: DISCOUNT_TYPES.PERCENTAGE,
        },
        discountValue: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: function (value) {
                    if (this.discountType === DISCOUNT_TYPES.PERCENTAGE) {
                        return value <= 100;
                    }
                    return true;
                },
                message: 'Percentage discount cannot exceed 100%',
            },
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        usageCount: {
            type: Number,
            default: 0,
        },
    },
    { timestamps: true }
);

// Index for fast lookup by code (used in every pricing call)
referralCodeSchema.index({ code: 1 });
// Index for fetching a user's own code
referralCodeSchema.index({ userId: 1 });

module.exports = mongoose.model('ReferralCode', referralCodeSchema);