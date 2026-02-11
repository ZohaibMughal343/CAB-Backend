const FeedbackRepository = require('../repositories/feedback.repository.cjs');
const { sendThankYouEmail } = require('../helpers/sendEmail.helper.cjs');

class FeedbackService {
  constructor({
    repository = new FeedbackRepository(),
    mailer = sendThankYouEmail,
  } = {}) {
    this.repo = repository;
    this.mailer = mailer;
  }

  async createAndSendEmail(payload) {
    const savedFeedback = await this.repo.create(payload);

    if (typeof this.mailer === 'function') {
      this._safeSendEmail(savedFeedback);
    }

    delete savedFeedback.ipHash;
    delete savedFeedback.__v;
    delete savedFeedback.metadata;

    return savedFeedback;
  }

  _safeSendEmail(savedFeedback) {
    this.mailer(savedFeedback.email, savedFeedback).catch((error) => {
      console.error('Failed to send feedback thank you email:', error);
    });
  }

  async getAllFeedbackList(query = {}) {
    return await this.repo.fetchAll(query);
  }

  async destroyFeedbackUniqueID(id = {}) {
    return await this.repo.deleteById(id);
  }
}

module.exports = FeedbackService;
