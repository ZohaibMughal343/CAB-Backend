const mongoose = require('mongoose');

const FeedbackSchema = new mongoose.Schema(
  {
    rating: { type: Number, min: 0, max: 5, required: false },
    comment: { type: String, trim: true, maxlength: 5000 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    ipHash: { type: String }, // hashed ip for privacy (optional)
    status: {
      type: String,
      enum: ['received', 'reviewed', 'archived'],
      default: 'received',
    },
    adminNotes: { type: String },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.Feedback || mongoose.model('Feedback', FeedbackSchema);
