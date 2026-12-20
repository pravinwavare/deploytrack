require('dotenv').config();
const mongoose = require('mongoose');
const appModule = require('./app');
const { validateEnvironment } = require('./config/environment');

let config;
try {
  config = validateEnvironment(process.env);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const app = appModule.createApp(config.clientUrl);

mongoose
  .connect(config.mongoUri)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(config.port, () => console.log(`Server running on port ${config.port}`));
  })
  .catch((err) => {
    console.error('DB connection failed:', {
      name: err.constructor?.name || 'Error',
      code: typeof err.code === 'number' ? err.code : undefined,
    });
    process.exit(1);
  });