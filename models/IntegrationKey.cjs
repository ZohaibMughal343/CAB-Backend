const mongoose = require('mongoose');

const IntegrationKeySchema = new mongoose.Schema(
  {
    apiKeyName: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      // e.g., "Iconify", "Google Fonts", "Unsplash"
    },
    apiKeyUrl: {
      type: String,
      required: true,
      unique: true,
    },
    apiKeyType: {
      type: String,
      enum: ['icon', 'font', 'photo', 'other'],
      required: true,
      unique: true,
    },
    createdAt: {
      type: Date,
      default: Date.now(),
    },
    updatedAt: {
      type: Date,
      default: Date.now(),
    },
  },
  { timestamps: true }
);

const IntegrationKey = mongoose.model('IntegrationKey', IntegrationKeySchema);
module.exports = IntegrationKey;
