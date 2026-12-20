const CLIENT_STATUS_MESSAGES = {
  400: 'Bad request',
  401: 'Unauthorized',
  404: 'Route not found',
  409: 'Conflict',
};

const logError = (err) => {
  const frames = typeof err.stack === 'string'
    ? err.stack.split('\n').filter((line) => /^\s+at\s/.test(line)).join('\n')
    : '';

  console.error('API request failed', {
    name: err.constructor?.name || 'Error',
    code: typeof err.code === 'number' ? err.code : undefined,
    status: err.status || err.statusCode,
    stack: frames,
  });
};

module.exports = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  logError(err);

  if (err.code === 11000) {
    return res.status(409).json({ success: false, message: 'Duplicate value' });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid ID' });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ success: false, message: 'Validation failed' });
  }

  const status = err.status || err.statusCode;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return res.status(status).json({
      success: false,
      message: CLIENT_STATUS_MESSAGES[status] || 'Request failed',
    });
  }

  res.status(500).json({ success: false, message: 'Internal server error' });
};