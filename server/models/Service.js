const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    environment: { type: String, enum: ['dev', 'staging', 'prod'], required: true },
    repoUrl: { type: String, trim: true },
    status: { type: String, enum: ['healthy', 'degraded', 'down'], default: 'healthy' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

serviceSchema.index({ createdBy: 1, createdAt: -1 });

module.exports = mongoose.model('Service', serviceSchema);