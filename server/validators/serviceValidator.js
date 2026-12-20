const Joi = require('joi');

exports.createServiceSchema = Joi.object({
  name: Joi.string().min(2).max(60).required(),
  environment: Joi.string().valid('dev', 'staging', 'prod').required(),
  repoUrl: Joi.string().uri().allow('').optional(),
  status: Joi.string().valid('healthy', 'degraded', 'down').optional(),
});

exports.updateServiceSchema = Joi.object({
  name: Joi.string().min(2).max(60),
  environment: Joi.string().valid('dev', 'staging', 'prod'),
  repoUrl: Joi.string().uri().allow(''),
  status: Joi.string().valid('healthy', 'degraded', 'down'),
}).min(1);