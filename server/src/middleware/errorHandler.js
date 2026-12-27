const { ZodError } = require('zod');
const { env } = require('../config/env');

/**
 * Turns any error into a consistent JSON response:
 *   { "error": { "message": "...", "details": [...] } }
 *
 * Known error types get a sensible status code; anything unexpected becomes a 500
 * whose internal message is hidden in production.
 */
function toHttpError(err) {
  if (err instanceof ZodError) {
    return {
      status: 400,
      message: 'Validation failed',
      details: err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
    };
  }

  if (err.name === 'AppError') {
    return { status: err.statusCode, message: err.message, details: err.details };
  }

  // Mongoose: a value that can't be converted, e.g. an invalid ObjectId.
  if (err.name === 'CastError') {
    return { status: 400, message: `Invalid value for ${err.path}` };
  }

  // Mongoose schema validation (a safety net behind the Zod checks).
  if (err.name === 'ValidationError' && err.errors) {
    return {
      status: 400,
      message: 'Validation failed',
      details: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    };
  }

  // MongoDB unique index violation.
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'Value';
    return { status: 409, message: `${field} already exists` };
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return { status: 401, message: 'Your session is invalid or has expired. Please log in again.' };
  }

  // Thrown by express.json() for a broken JSON body.
  if (err.type === 'entity.parse.failed') {
    return { status: 400, message: 'Request body is not valid JSON' };
  }

  if (err.type === 'entity.too.large') {
    return { status: 413, message: 'Request body is too large' };
  }

  return { status: 500, message: err.message || 'Something went wrong' };
}

// eslint-disable-next-line no-unused-vars -- Express needs all 4 arguments to treat this as an error handler.
function errorHandler(err, req, res, next) {
  const { status, message, details } = toHttpError(err);

  if (status >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  const safeMessage = status >= 500 && env.nodeEnv === 'production' ? 'Internal server error' : message;

  res.status(status).json({
    error: {
      message: safeMessage,
      ...(details !== undefined && { details }),
    },
  });
}

module.exports = errorHandler;
module.exports.toHttpError = toHttpError;
