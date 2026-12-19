const Service = require('../models/Service');
const Deployment = require('../models/Deployment');

exports.getSummary = async (req, res) => {
  const owner = req.user._id;

  const [
    totalServices,
    healthy,
    degraded,
    down,
    totalDeployments,
    successCount,
    failedCount,
    recent,
  ] = await Promise.all([
    Service.countDocuments({ createdBy: owner }),
    Service.countDocuments({ createdBy: owner, status: 'healthy' }),
    Service.countDocuments({ createdBy: owner, status: 'degraded' }),
    Service.countDocuments({ createdBy: owner, status: 'down' }),
    Deployment.countDocuments({ deployedBy: owner }),
    Deployment.countDocuments({ deployedBy: owner, status: 'success' }),
    Deployment.countDocuments({ deployedBy: owner, status: 'failed' }),
    Deployment.find({ deployedBy: owner })
      .populate('service', 'name environment')
      .sort({ createdAt: -1 })
      .limit(5),
  ]);

  const successRate = totalDeployments
    ? Math.round((successCount / totalDeployments) * 100)
    : 0;

  res.json({
    success: true,
    data: {
      totalServices,
      servicesByStatus: { healthy, degraded, down },
      totalDeployments,
      failedDeployments: failedCount,
      successRate,
      recentDeployments: recent,
    },
  });
};