const mongoose = require('mongoose');

const deploymentSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    version: { type: String, required: true, trim: true },
    status: { type: String, enum: ['success', 'failed', 'rolled-back'], required: true },
    notes: { type: String, trim: true, default: '' },
    deployedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

deploymentSchema.index({ service: 1, createdAt: -1 });
deploymentSchema.index({ deployedBy: 1, createdAt: -1 });

module.exports = mongoose.model('Deployment', deploymentSchema);