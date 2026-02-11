const rateLimit = require('express-rate-limit');

// General rate limiter (300 requests per 15 minute)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minute
  max: 300, // Max 300 requests per IP
  message: 'Too many requests, please try again after 15 minute.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict rate limiter (5 requests per 1 minute)
const strictLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 15, // Max 15 requests per IP
  message: 'Too many requests to this endpoint, please wait 1 minute.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Export both limiters
module.exports = {
  generalLimiter,
  strictLimiter,
};
