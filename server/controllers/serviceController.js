const Service = require('../models/Service');
const Deployment = require('../models/Deployment');

exports.createService = async (req, res) => {
  const service = await Service.create({ ...req.body, createdBy: req.user._id });
  res.status(201).json({ success: true, data: service });
};

exports.getServices = async (req, res) => {
  const { environment, status, search, page: requestedPage, limit: requestedLimit } =
    req.validatedQuery;
  const page = requestedPage || 1;
  const limit = requestedLimit || 10;

  const filter = { createdBy: req.user._id };
  if (environment) filter.environment = environment;
  if (status) filter.status = status;
  if (search) {
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.name = { $regex: safe, $options: 'i' };
  }

  const [data, total] = await Promise.all([
    Service.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Service.countDocuments(filter),
  ]);

  res.json({ success: true, data, page, pages: Math.ceil(total / limit), total });
};

exports.getService = async (req, res) => {
  const service = await Service.findOne({
    _id: req.validatedParams.id,
    createdBy: req.user._id,
  });
  if (!service) {
    return res.status(404).json({ success: false, message: 'Service not found' });
  }
  res.json({ success: true, data: service });
};

exports.updateService = async (req, res) => {
  const service = await Service.findOneAndUpdate(
    { _id: req.validatedParams.id, createdBy: req.user._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!service) {
    return res.status(404).json({ success: false, message: 'Service not found' });
  }
  res.json({ success: true, data: service });
};

exports.deleteService = async (req, res) => {
  const service = await Service.findOneAndDelete({
    _id: req.validatedParams.id,
    createdBy: req.user._id,
  });
  if (!service) {
    return res.status(404).json({ success: false, message: 'Service not found' });
  }
  await Deployment.deleteMany({
    service: service._id,
    deployedBy: req.user._id,
  });
  res.json({ success: true, message: 'Service and its deployments deleted' });
};