const Joi = require('joi');

exports.createDeploymentSchema = Joi.object({
  service: Joi.string().hex().length(24).required(),
  version: Joi.string().min(1).max(30).required(),
  status: Joi.string().valid('success', 'failed', 'rolled-back').required(),
  notes: Joi.string().max(500).allow('').optional(),
});