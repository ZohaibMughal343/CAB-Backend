const { ApiError } = require('../errors/ApiError.cjs');

const urlVersioning = (version) => (req, res, next) => {
  if (req.path.startsWith(`/api/${version}`)) {
    return next();
  }
  throw new ApiError(400, 'API version not specified in URL');
};

module.exports = urlVersioning;
