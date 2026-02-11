const jwt = require('jsonwebtoken');
const { secret } = require('../config/secret.cjs');

module.exports.generateToken = (userInfo) => {
  return jwt.sign(
    {
      _id: userInfo._id,
      name: userInfo.name,
      email: userInfo.email,
      role: userInfo.role,
    },
    secret.token_secret,
    { expiresIn: '7days' }
  );
};

// tokenForVerify
module.exports.tokenForVerify = (user) => {
  return jwt.sign(
    {
      _id: user._id,
      name: user.name,
      email: user.email,
      password: user.password,
    },
    secret.jwt_secret_for_verify,
    { expiresIn: '15m' }
  );
};
