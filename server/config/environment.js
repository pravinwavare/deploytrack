const { isJwtSecretStrong } = require('./jwt');

const DEFAULT_CLIENT_URL = 'http://localhost:5173';

const validateMongoUri = (mongoUri) => {
  if (typeof mongoUri !== 'string' || !mongoUri.trim()) {
    throw new Error('MONGO_URI is required');
  }

  try {
    const parsed = new URL(mongoUri);
    if (
      !['mongodb:', 'mongodb+srv:'].includes(parsed.protocol) ||
      !parsed.hostname
    ) {
      throw new Error();
    }
  } catch {
    throw new Error('MONGO_URI must be a valid MongoDB URI');
  }

  return mongoUri;
};

const validateClientUrl = (clientUrl, isProduction) => {
  if (!clientUrl && isProduction) {
    throw new Error('CLIENT_URL is required in production');
  }

  const origin = clientUrl || DEFAULT_CLIENT_URL;
  if (origin === '*') {
    throw new Error('CLIENT_URL must be a specific trusted origin');
  }

  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    throw new Error('CLIENT_URL must be a valid origin');
  }

  if (
    !['http:', 'https:'].includes(parsed.protocol) ||
    parsed.origin !== origin ||
    parsed.username ||
    parsed.password ||
    (isProduction && ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname))
  ) {
    throw new Error('CLIENT_URL must be a specific trusted origin');
  }

  return origin;
};

const validateEnvironment = (env = process.env) => {
  const mongoUri = validateMongoUri(env.MONGO_URI);
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required');
  }
  if (!isJwtSecretStrong(env.JWT_SECRET)) {
    throw new Error('JWT_SECRET must be at least 32 bytes');
  }

  const rawPort = env.PORT || '5000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  return {
    mongoUri,
    jwtSecret: env.JWT_SECRET,
    port,
    clientUrl: validateClientUrl(env.CLIENT_URL, env.NODE_ENV === 'production'),
  };
};

module.exports = {
  DEFAULT_CLIENT_URL,
  validateEnvironment,
};
