const AppError = require('../utils/AppError');

// Runs only when no route matched the request.
const notFound = (req, res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

module.exports = notFound;
