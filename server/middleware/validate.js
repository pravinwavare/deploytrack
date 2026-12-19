module.exports = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, {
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
  req.body = value; // cleaned data (for example, email lowercased)
  next();
};