const jwt = require('jsonwebtoken');
const { promisify } = require('util');
const { secret } = require('../config/secret.cjs');
const User = require('../models/User.cjs');
const Admin = require('../models/Admin.cjs');
const { asyncHandler, ApiError } = require('../errors/ApiError.cjs');
/**
 * 1. check if token exists
 * 2. if not token send res
 * 3. decode the token
 * 4. if valid next
 */
const verifyToken = asyncHandler(async (req, res, next) => {
  const token = req.headers?.authorization?.split(' ')?.[1];

  if (!token) {
    return res.status(401).json({
      status: 'fail',
      error: 'Not authorized',
    });
  }

  const decoded = await (async () => {
    try {
      return await promisify(jwt.verify)(token, secret.token_secret);
    } catch (err) {
      switch (err.name) {
        case 'TokenExpiredError':
          throw new ApiError(401, 'Authentication failed: Token has expired');
        case 'JsonWebTokenError':
          throw new ApiError(401, 'Authentication failed: Invalid token');
        case 'NotBeforeError':
          throw new ApiError(401, 'Authentication failed: Token not active yet');
        default:
          throw new ApiError(401, 'Authentication failed: Token verification failed');
      }
    }
  })();

  // Attempt to find a user (regular or admin) by email from the decoded token (Parallel Lookup)
  const [userInfo, adminInfo] = await Promise.all([User.findOne({ email: decoded.email }), Admin.findOne({ email: decoded.email })])

  const loggedInPerson = userInfo || adminInfo;

  if (!loggedInPerson) {
    throw new ApiError(401, 'Authentication failed: user not found');
  }

  // Attach the found user (either User or Admin) to the request object
  req.user = loggedInPerson;

  next();
});

module.exports = verifyToken;
