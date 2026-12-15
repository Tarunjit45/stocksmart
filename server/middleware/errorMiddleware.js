class AppError extends Error {
  constructor(message, statusCode = 400, field = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.field = field;
  }
}

function notFoundHandler(_req, res) {
  return res.status(404).json({
    success: false,
    message: 'API route not found',
  });
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    const payload = {
      success: false,
      message: err.message,
    };
    if (err.field) {
      payload.field = err.field;
    }
    return res.status(err.statusCode).json(payload);
  }

  // Mongoose invalid ObjectId / cast failure
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'identifier'} format`,
    });
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages[0] || 'Validation failed',
      errors: messages,
    });
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    const keys = Object.keys(err.keyPattern || {});
    if (keys.includes('email')) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists',
        field: 'email',
      });
    }
    if (keys.includes('sku')) {
      return res.status(400).json({
        success: false,
        message: 'A product with this SKU already exists in your inventory',
        field: 'sku',
      });
    }
    return res.status(400).json({
      success: false,
      message: 'Duplicate record already exists',
    });
  }

  // Unexpected error — never leak stack trace or internal details
  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled server error:', err.message);
  }

  return res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred',
  });
}

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
