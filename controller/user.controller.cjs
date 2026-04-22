const bcrypt = require('bcryptjs');
const User = require('../models/User.cjs');
const { generateToken } = require('../helpers/token.helpers.cjs');
const admin = require('../helpers/firebaseAdmin.helpers.cjs');
const { sendEmail } = require('../config/email.cjs');
const { tokenForVerify } = require('../helpers/token.helpers.cjs');
const { secret } = require('../config/secret.cjs');

const { OAuth2Client } = require('google-auth-library');
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

module.exports.registerUser = async (req, res, next) => {
  const { email, name, password, isGoogleSignUp } = req.body;
  console.log(isGoogleSignUp);
  const user = await User.findOne({ email });
  if (user) {
    return res.send({ status: 'failed', message: 'Email already exists' });
  }

  const newUserData = {
    name,
    email,
    password: password || '', // Google users may not have a password
    isGoogleSignUp: isGoogleSignUp || false, // Set flag based on signup type
    status: isGoogleSignUp ? 'active' : 'inactive', // Set status accordingly
  };

  const savedUser = await User.create(newUserData);

  if (!isGoogleSignUp) {
    // Generate email verification token for manual sign-up
    const token = savedUser.generateConfirmationToken();
    savedUser.confirmationToken = token;
    savedUser.confirmationTokenExpires = new Date(Date.now() + 15 * 60 * 1000); // Token expires in 15 minutes
    await savedUser.save({ validateBeforeSave: false });

    const mailData = {
      from: secret.email_user,
      to: email,
      subject: 'Verify Your Email',
      html: `
          <h2>Hello ${name}</h2>
          <p>Verify your email address to complete the signup and login into your <strong>Create a Button</strong> account.</p>
          <p>This link will expire in <strong>15 minutes</strong>.</p>
          <p>Click this link to activate your account:</p>
          <a href="${secret.client_url}/email-verify/${token}" style="background:#22c55e;color:white;border:1px solid #22c55e; padding: 10px 15px; border-radius: 4px; text-decoration:none;">Verify Account</a>
          <p>If you did not initiate this request, please contact us immediately at support@createabutton.com</p>
          <p>Thank you</p>
          <strong>Create a Button Team</strong>
        `,
    };

    const message = 'Please check your email to verify!';
    sendEmail(mailData, res, message);

    res.status(201).json({ status: 'success', message });
  } else {
    const token = savedUser.generateConfirmationToken();
    savedUser.confirmationToken = token;
    savedUser.confirmationTokenExpires = new Date(Date.now() + 15 * 60 * 1000); // Token expires in 15 minutes
    await savedUser.save({ validateBeforeSave: true });
    res.status(201).json({
      status: 'success',
      message: 'User created successfully. Please verify your email.',
      data: savedUser,
    });
  }
};

/**
 * 1. Check if Email and password are given
 * 2. Load user with email
 * 3. if not user send res
 * 4. compare password
 * 5. if password not correct send res
 * 6. check if user is active
 * 7. if not active send res
 * 8. generate token
 * 9. send user and token
 */

module.exports.googleUserSignup = async (req, res, next) => {
  const { idToken } = req.body;

  // 1️⃣ Verify Google ID token
  const ticket = await client.verifyIdToken({
    idToken,
    audience: process.env.GOOGLE_CLIENT_ID, // your Google OAuth client ID
  });

  const payload = ticket.getPayload();
  const { email, name } = payload;

  // 2️⃣ Find or create the user in your DB
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name,
      email,
      password: '', // Google signup, no password
      isGoogleSignUp: true,
      status: 'active',
    });
  }

  // Optional: set role
  user.role = 'admin';
  await user.save();

  // 3️⃣ Generate your backend JWT
  const token = generateToken(user);

  // 4️⃣ Send response
  res.status(200).json({
    data: {
      user: {
        _id: user._id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        image: user.image,
        role: user.role,
      },
      accessToken: token,
    },
  });
};

module.exports.loginUser = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(401).json({
      status: 'fail',
      message: 'Please provide your credentials',
    });
  }

  const user = await User.findOne({ email });

  if (!user) {
    return res.status(401).json({
      status: 'fail',
      message: 'No user found. Please create an account',
    });
  }

  const isPasswordValid = user.comparePassword(password, user.password);

  if (!isPasswordValid) {
    return res.status(403).json({
      status: 'fail',
      message: 'Password is not correct',
    });
  }

  if (user.status != 'active') {
    return res.status(401).json({
      status: 'fail',
      message: 'Your account is not active yet.',
    });
  }

  const token = generateToken(user);

  const { password: pwd, ...others } = user.toObject();

  res.status(200).json({
    status: 'success',
    message: 'Successfully logged in',
    data: {
      user: others,
      accessToken: token,
    },
  });
};

// get me
module.exports.getMe = async (req, res) => {
  const user = await User.findOne({ email: req?.user?.email });
  res.status(200).json({
    status: 'success',
    data: { user },
  });
};
// confirmEmail
module.exports.confirmEmail = async (req, res) => {
  const { token } = req.params;
  const user = await User.findOne({ confirmationToken: token });
  console.log("token:", token);
  console.log("user:", user);

  if (!user) {
    return res.status(403).json({
      status: 'fail',
      error: 'user not found',
    });
  }

  const expired = new Date() > new Date(user.confirmationTokenExpires);

  if (expired) {
    return res.status(401).json({
      status: 'fail',
      error: 'Token expired',
    });
  }

  user.status = 'active';
  user.confirmationToken = undefined;
  user.confirmationTokenExpires = undefined;

  user.save({ validateBeforeSave: false });

  const accessToken = generateToken(user);

  const { password: pwd, ...others } = user.toObject();

  res.status(200).json({
    status: 'success',
    message: 'Successfully activated your account.',
    data: {
      user: others,
      token: accessToken,
    },
  });
};

// forgetPassword
module.exports.forgetPassword = async (req, res) => {
  const { verifyEmail } = req.body;
  const user = await User.findOne({ email: verifyEmail });
  if (!user) {
    return res.status(404).send({
      message: 'User Not found with this email!',
    });
  } else {
    const token = tokenForVerify(user);
    const body = {
      from: secret.email_user,
      to: `${verifyEmail}`,
      subject: 'Password Reset',
      html: `<h2>Hello ${verifyEmail}</h2>
        <p>A request has been received to change the password for your <strong>Create a Button</strong> account </p>

        <p>This link will expire in <strong> 15 minute</strong>.</p>

        <p style="margin-bottom:20px;">Click this link for reset your password</p>

        <a href="${secret.client_url}/forget-password/${token}" style="background:#22c55e;color:white;border:1px solid #22c55e; padding: 10px 15px; border-radius: 4px; text-decoration:none;">Reset Password</a>

        <p style="margin-top: 35px;">If you did not initiate this request, please contact us immediately at support@createabutton.com</p>

        <p style="margin-bottom:0px;">Thank you</p>
        <strong>Create a Button Team</strong>
        `,
    };
    user.confirmationToken = token;
    const date = new Date();
    date.setDate(date.getDate() + 1);
    user.confirmationTokenExpires = date;
    user.save({ validateBeforeSave: false });
    const message = 'Please check your email to reset password!';
    sendEmail(body, res, message);
  }
};

// confirm-forget-password
module.exports.confirmUserForgetPass = async (req, res) => {
  const { token, password } = req.body;
  const user = await User.findOne({ confirmationToken: token });

  if (!user) {
    return res.status(403).json({
      status: 'fail',
      error: 'Invalid token',
    });
  }

  const expired = new Date() > new Date(user.confirmationTokenExpires);

  if (expired) {
    return res.status(401).json({
      status: 'fail',
      error: 'Token expired',
    });
  } else {
    const newPassword = bcrypt.hashSync(password);
    // console.log(newPassword)
    await User.updateOne(
      { confirmationToken: token },
      { $set: { password: newPassword } }
    );

    user.confirmationToken = undefined;
    user.confirmationTokenExpires = undefined;

    user.save({ validateBeforeSave: false });

    res.status(200).json({
      status: 'success',
      message: 'Password reset successfully',
    });
  }
};

// change password
module.exports.changePassword = async (req, res) => {
  const email = req.body.email;
  const password = req.body.password;
  const user = await User.findOne({ email: email });
  // Check if the user exists
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }
  // Compare the current password with the one in the database
  const isMatch = bcrypt.compareSync(password, user.password);
  // If the current password is incorrect
  if (!isMatch) {
    return res.status(401).json({ message: 'Incorrect current password' });
  }
  const hashedPassword = bcrypt.hashSync(req.body.newPassword);
  await User.updateOne({ email: email }, { password: hashedPassword });

  res.status(200).json({ message: 'Password changed successfully' });
};

// update a profile
module.exports.updateUser = async (req, res) => {
  const userId = req.user.id;
  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json({
      status: "failed",
      message: "User not found",
    });
  }

  // Only update fields that were actually sent in the request
  const allowedFields = ["name", "email", "phone", "address", "bio"];

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      user[field] = req.body[field];
    }
  });

  const updatedUser = await user.save();
  const token = generateToken(updatedUser);

  res.status(200).json({
    status: "success",
    message: "Successfully updated profile",
    data: {
      user: updatedUser,
      token,
    },
  });
};
