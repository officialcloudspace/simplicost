const { error } = require('../utils/response');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.url}`, err);

  // Prisma known errors
  if (err.code === 'P2002') {
    const field = err.meta?.target?.join(', ') || 'field';
    return error(res, `Duplicate value for: ${field}`, 409);
  }
  if (err.code === 'P2025') {
    return error(res, 'Record not found', 404);
  }
  if (err.code === 'P2003') {
    return error(res, 'Related record not found', 400);
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') return error(res, 'Invalid token', 401);
  if (err.name === 'TokenExpiredError')  return error(res, 'Token expired', 401);

  // Validation errors (express-validator)
  if (err.type === 'validation') {
    return error(res, 'Validation failed', 422, err.errors);
  }

  // CORS error
  if (err.message?.startsWith('CORS blocked')) {
    return error(res, err.message, 403);
  }

  // Default
  const statusCode = err.statusCode || 500;
  const message    = process.env.NODE_ENV === 'production' && statusCode === 500
    ? 'Internal server error'
    : err.message || 'Internal server error';

  return error(res, message, statusCode);
};

module.exports = errorHandler;
