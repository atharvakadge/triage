/**
 * An error we throw on purpose, carrying the HTTP status to send back.
 * Anything that is NOT an AppError is treated as unexpected (500).
 */
class AppError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

module.exports = AppError;
