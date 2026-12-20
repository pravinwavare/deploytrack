const Deployment = require('../models/Deployment');
const Service = require('../models/Service');

exports.createDeployment = async (req, res) => {
  const service = await Service.findOne({
    _id: req.body.service,
    createdBy: req.user._id,
  });
  if (!service) {
    return res.status(404).json({ success: false, message: 'Service not found' });
  }

  const deployment = await Deployment.create({
    ...req.body,
    deployedBy: req.user._id,
  });
  res.status(201).json({ success: true, data: deployment });
};

exports.getDeployments = async (req, res) => {
  const { service, status, page: requestedPage, limit: requestedLimit } =
    req.validatedQuery;
  const page = requestedPage || 1;
  const limit = requestedLimit || 10;

  const filter = { deployedBy: req.user._id };
  if (service) filter.service = service;
  if (status) filter.status = status;

  const [data, total] = await Promise.all([
    Deployment.find(filter)
      .populate('service', 'name environment')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Deployment.countDocuments(filter),
  ]);

  res.json({ success: true, data, page, pages: Math.ceil(total / limit), total });
};

exports.deleteDeployment = async (req, res) => {
  const deployment = await Deployment.findOneAndDelete({
    _id: req.validatedParams.id,
    deployedBy: req.user._id,
  });
  if (!deployment) {
    return res.status(404).json({ success: false, message: 'Deployment not found' });
  }
  res.json({ success: true, message: 'Deployment deleted' });
};