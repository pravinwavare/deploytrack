const Joi = require('joi');

const paginationFields = {
  page: Joi.number().integer().min(1).max(1000000),
  limit: Joi.number().integer().min(1).max(50),
};

exports.serviceQuerySchema = Joi.object({
  ...paginationFields,
  environment: Joi.string().valid('dev', 'staging', 'prod').empty(''),
  status: Joi.string().valid('healthy', 'degraded', 'down').empty(''),
  search: Joi.string().max(100).allow(''),
});

exports.deploymentQuerySchema = Joi.object({
  ...paginationFields,
  service: Joi.string().hex().length(24).empty(''),
  status: Joi.string().valid('success', 'failed', 'rolled-back').empty(''),
});

exports.objectIdParamsSchema = Joi.object({
  id: Joi.string().hex().length(24).required(),
});
