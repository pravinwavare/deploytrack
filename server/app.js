const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const deploymentRoutes = require('./routes/deploymentRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const errorHandler = require('./middleware/errorHandler');

const DEFAULT_CLIENT_URL = 'http://localhost:5173';

const createApp = (clientUrl = process.env.CLIENT_URL || DEFAULT_CLIENT_URL) => {
  const app = express();

  app.use(cors({
    origin: (origin, callback) => callback(null, !origin || origin === clientUrl),
  }));
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'API running' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/deployments', deploymentRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
  });

  app.use(errorHandler);

  return app;
};

const app = createApp();
app.createApp = createApp;

module.exports = app;