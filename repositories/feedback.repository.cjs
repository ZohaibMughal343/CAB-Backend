const FeedbackModel = require('../models/Feedback.cjs');

class FeedbackRepository {
  constructor(model = FeedbackModel) {
    this.model = model;
  }

  async create(doc) {
    const instance = new this.model(doc);
    return instance.save();
  }

  async findById(id) {
    return this.model.findById(id).lean();
  }

  async fetchAll() {
    const [feedback, total] = await Promise.all([
      this.model.find({}).lean(),
      this.model.countDocuments(),
    ]);
    return {
      feedback,
      metadata: { totalCount: total },
    };
  }

  async deleteById(id) {
    return this.model.findByIdAndDelete(id).lean();
  }
}

module.exports = FeedbackRepository;
