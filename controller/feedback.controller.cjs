let FeedbackService = require('../services/feedback.service.cjs');
const crypto = require('crypto');

// Create a service instance (or inject one in app bootstrap for easier testing)
const feedbackService = new FeedbackService();

function hashIp(ip) {
  if (!ip) return null;
  return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 32);
}

async function createFeedback(req, res) {
  const { rating, comment, email, metadata } = req.body;
  const ip = req.ip || req.connection.remoteAddress;
  const ipHash = hashIp(ip);

  const responseFeedback = await feedbackService.createAndSendEmail({
    rating,
    comment,
    email,
    metadata,
    ipHash,
  });

  return res.status(201).json(responseFeedback);
}

async function getAllFeedback(req, res) {
  const responseFeedbacks = await feedbackService.getAllFeedbackList();
  return res.status(200).json({
    success: true,
    ...responseFeedbacks,
  });
}

async function deleteFeedbackUniqueID(req, res) {
  const feedbackId = req.params.id;
  await feedbackService.destroyFeedbackUniqueID(feedbackId);
  return res.status(204).end();
}

module.exports = { createFeedback, getAllFeedback, deleteFeedbackUniqueID };
