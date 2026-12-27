/**
 * Express 4 does not catch errors thrown inside async route handlers.
 * This wrapper forwards any rejected promise to next(), so the central
 * error handler can turn it into a proper JSON response.
 */
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

module.exports = asyncHandler;
