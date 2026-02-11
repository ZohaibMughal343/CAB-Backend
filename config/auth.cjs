require('dotenv').config({ path: '.env' });
const { secret } = require('./secret.cjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin.cjs');

const signInToken = (user) => {
  return jwt.sign(
    {
      _id: user._id,
      name: user.name,
      email: user.email,
      address: user.address,
      phone: user.phone,
      image: user.image,
    },
    secret.token_secret,
    {
      expiresIn: '2d',
    }
  );
};

const tokenForVerify = (user) => {
  return jwt.sign(
    {
      _id: user._id,
      name: user.name,
      email: user.email,
      password: user.password,
    },
    secret.jwt_secret_for_verify,
    { expiresIn: '10m' }
  );
};

const isAdmin = async (req, res, next) => {
  const admin = await Admin.findOne({ role: 'Admin' });
  if (admin) {
    next();
  } else {
    res.status(401).send({
      message: 'User is not Admin',
    });
  }
};

module.exports = {
  signInToken,
  tokenForVerify,
  isAdmin,
};
