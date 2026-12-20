module.exports = (schema, source = 'body') => (req, res, next) => {
  const { error, value } = schema.validate(req[source], {
    abortEarly: false,   // report all errors, not just the first
    stripUnknown: true,  // drop fields we didn't expect
  });
  if (error) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: error.details.map((d) => d.message),
    });
  }
  if (source === 'body') {
    req.body = value;
  } else {
    const key = `validated${source[0].toUpperCase()}${source.slice(1)}`;
    req[key] = value;
  }
  next();
};