const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { env } = require('../config/env');

/**
 * Protects a route: expects "Authorization: Bearer <token>".
 * On success the logged-in user is available as req.user.
 */
async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new AppError(401, 'Please log in to continue'));
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret); // throws if tampered with or expired
    const user = await User.findById(payload.sub);
    if (!user) {
      return next(new AppError(401, 'This account no longer exists'));
    }
    req.user = user;
    return next();
  } catch (err) {
    return next(err); // JWT errors are mapped to 401 by the error handler
  }
}

module.exports = requireAuth;
