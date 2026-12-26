const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { env } = require('../config/env');

const signToken = (user) =>
  jwt.sign({ sub: user._id.toString() }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

async function register(req, res) {
  const { name, email, password } = req.validated.body;

  if (await User.exists({ email })) {
    throw new AppError(409, 'An account with this email already exists');
  }

  const user = await User.create({ name, email, password });
  res.status(201).json({ data: { user, token: signToken(user) } });
}

async function login(req, res) {
  const { email, password } = req.validated.body;
  const user = await User.findOne({ email }).select('+password');

  // Same message for "no such user" and "wrong password", so attackers
  // can't use the login form to find out which emails are registered.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError(401, 'Invalid email or password');
  }

  res.json({ data: { user, token: signToken(user) } });
}

async function me(req, res) {
  res.json({ data: { user: req.user } });
}

module.exports = { register, login, me };
