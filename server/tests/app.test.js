process.env.JWT_SECRET = 'deploytrack-test-secret-with-at-least-thirty-two-bytes';
process.env.CLIENT_URL = 'http://localhost:5173';

const bcrypt = require('bcryptjs');
const fs = require('fs');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const path = require('path');
const { spawnSync } = require('child_process');
const request = require('supertest');
const createRateLimit = require('../middleware/rateLimit');
const { ALGORITHM, AUDIENCE, ISSUER, isJwtSecretStrong } = require('../config/jwt');
const { validateEnvironment } = require('../config/environment');
const errorHandler = require('../middleware/errorHandler');

jest.mock('../models/User', () => {
  const model = jest.fn();
  model.findOne = jest.fn();
  model.findById = jest.fn();
  model.create = jest.fn();
  return model;
});

jest.mock('../models/Service', () => {
  const model = jest.fn();
  model.create = jest.fn();
  model.findOne = jest.fn();
  model.findOneAndUpdate = jest.fn();
  model.findOneAndDelete = jest.fn();
  model.find = jest.fn();
  model.countDocuments = jest.fn();
  model.deleteMany = jest.fn();
  return model;
});

jest.mock('../models/Deployment', () => {
  const model = jest.fn();
  model.create = jest.fn();
  model.findOne = jest.fn();
  model.findOneAndDelete = jest.fn();
  model.find = jest.fn();
  model.countDocuments = jest.fn();
  model.deleteMany = jest.fn();
  return model;
});

const app = require('../app');
const User = require('../models/User');
const Service = require('../models/Service');
const Deployment = require('../models/Deployment');

const user = {
  _id: '507f1f77bcf86cd799439011',
  name: 'Test User',
  email: 'test@example.com',
  password: '',
};

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

function authHeaderFor(id) {
  const token = jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '1d',
    algorithm: ALGORITHM,
    issuer: ISSUER,
    audience: AUDIENCE,
  });
  return authHeader(token);
}

async function registerUser(overrides = {}) {
  const details = { ...user, ...overrides };
  details.password = await bcrypt.hash(details.password || 'secret123', 10);
  User.findOne.mockResolvedValue(null);
  User.create.mockImplementation(async (input) => ({
    ...details,
    ...input,
  }));

  const response = await request(app).post('/api/auth/register').send({
    name: details.name,
    email: details.email,
    password: overrides.password || 'secret123',
  });
  return { response, details };
}

beforeEach(() => {
  jest.clearAllMocks();
  User.findById.mockImplementation((id) => ({
    select: async () => ({ ...user, _id: id }),
  }));
});

describe('authentication', () => {
  test('registers a user and returns a JWT', async () => {
    const { response } = await registerUser();
    const token = jwt.decode(response.body.token, { complete: true });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.token).toBeDefined();
    expect(response.body.user.email).toBe('test@example.com');
    expect(token.header.alg).toBe('HS256');
    expect(token.payload.iss).toBe('deploytrack');
    expect(token.payload.aud).toBe('deploytrack-client');
  });

  test('rejects duplicate email registration', async () => {
    User.findOne.mockResolvedValue(user);
    const response = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'secret123',
    });

    expect(response.status).toBe(409);
  });

  test('logs in successfully and rejects an incorrect password', async () => {
    user.password = await bcrypt.hash('secret123', 10);
    User.findOne.mockResolvedValue(user);

    const success = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'secret123',
    });
    const failure = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'wrong-password',
    });

    expect(success.status).toBe(200);
    expect(success.body.token).toBeDefined();
    expect(failure.status).toBe(401);
  });

  test('returns the same login error for an unknown email and a wrong password', async () => {
    const hashedPassword = await bcrypt.hash('secret123', 10);
    User.findOne.mockImplementation(({ email }) =>
      Promise.resolve(email === 'test@example.com' ? { ...user, password: hashedPassword } : null)
    );

    const incorrectPassword = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'wrong-password',
    });
    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'unknown@example.com',
      password: 'wrong-password',
    });

    expect(incorrectPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(incorrectPassword.body);
  });

  test('rejects passwords outside the registration length limits', async () => {
    const tooShort = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: '1234567',
    });
    const tooLong = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'a'.repeat(73),
    });

    expect(tooShort.status).toBe(400);
    expect(tooLong.status).toBe(400);
    expect(User.create).not.toHaveBeenCalled();
  });

  test('rejects missing JWT and supports /api/auth/me', async () => {
    const { response: registered } = await registerUser();
    const missing = await request(app).get('/api/auth/me');
    const success = await request(app)
      .get('/api/auth/me')
      .set(authHeader(registered.body.token));

    expect(missing.status).toBe(401);
    expect(success.status).toBe(200);
    expect(success.body.data.email).toBe('test@example.com');
  });

  test('returns a server error when the user lookup fails during session verification', async () => {
    const { response: registered } = await registerUser();
    User.findById.mockReturnValue({
      select: jest.fn().mockRejectedValue(new Error('database unavailable')),
    });

    const response = await request(app)
      .get('/api/auth/me')
      .set(authHeader(registered.body.token));

    expect(response.status).toBe(500);
    expect(response.body.message).toBe('Internal server error');
  });

  test('rejects JWTs signed with another algorithm or audience', async () => {
    const otherAlgorithmToken = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { algorithm: 'HS384', issuer: 'deploytrack', audience: 'deploytrack-client' }
    );
    const otherAudienceToken = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', issuer: 'deploytrack', audience: 'another-client' }
    );
    const otherIssuerToken = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', issuer: 'another-issuer', audience: 'deploytrack-client' }
    );

    const wrongAlgorithm = await request(app)
      .get('/api/auth/me')
      .set(authHeader(otherAlgorithmToken));
    const wrongAudience = await request(app)
      .get('/api/auth/me')
      .set(authHeader(otherAudienceToken));
    const wrongIssuer = await request(app)
      .get('/api/auth/me')
      .set(authHeader(otherIssuerToken));

    expect(wrongAlgorithm.status).toBe(401);
    expect(wrongAudience.status).toBe(401);
    expect(wrongIssuer.status).toBe(401);
  });
});

describe('authentication rate limiting and JWT secret strength', () => {
  test('blocks requests over the configured rate limit', async () => {
    const limitedApp = express();
    limitedApp.post('/login', createRateLimit({ windowMs: 60_000, max: 2 }), (req, res) => {
      res.sendStatus(204);
    });

    expect((await request(limitedApp).post('/login')).status).toBe(204);
    expect((await request(limitedApp).post('/login')).status).toBe(204);
    const blocked = await request(limitedApp).post('/login');

    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  test('requires a JWT secret of at least 32 bytes', () => {
    expect(isJwtSecretStrong('s'.repeat(32))).toBe(true);
    expect(isJwtSecretStrong('s'.repeat(31))).toBe(false);
    expect(isJwtSecretStrong(undefined)).toBe(false);
  });
});

describe('centralized error handling', () => {
  let errorLogger;

  beforeEach(() => {
    errorLogger = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorLogger.mockRestore();
  });

  const createErrorApp = (error) => {
    const errorApp = express();
    errorApp.get('/error', (req, res, next) => next(error));
    errorApp.use(errorHandler);
    return errorApp;
  };

  test('returns a generic 500 response without exposing error details or logging secrets', async () => {
    const secret = 'mongodb://user:private-password@db.example/deploytrack';
    const response = await request(createErrorApp(new Error(`Database failure ${secret}`)))
      .get('/error');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'Internal server error',
    });
    expect(JSON.stringify(response.body)).not.toContain(secret);
    expect(errorLogger.mock.calls.flat().join(' ')).not.toContain(secret);
  });

  test('maps duplicate-key, Mongoose validation, and cast errors safely', async () => {
    const duplicateError = new Error('duplicate key details');
    duplicateError.code = 11000;
    const validationError = new mongoose.Error.ValidationError();
    const castError = new mongoose.Error.CastError('ObjectId', 'invalid', '_id');

    const duplicate = await request(createErrorApp(duplicateError)).get('/error');
    const validation = await request(createErrorApp(validationError)).get('/error');
    const cast = await request(createErrorApp(castError)).get('/error');

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toBe('Duplicate value');
    expect(validation.status).toBe(400);
    expect(validation.body.message).toBe('Validation failed');
    expect(cast.status).toBe(400);
    expect(cast.body.message).toBe('Invalid ID');
  });

  test.each([
    [400, 'Bad request'],
    [401, 'Unauthorized'],
    [404, 'Route not found'],
    [409, 'Conflict'],
  ])('preserves intentional HTTP %i errors with a safe message', async (status, message) => {
    const response = await request(createErrorApp({
      status,
      message: 'internal detail that should not be exposed',
    })).get('/error');

    expect(response.status).toBe(status);
    expect(response.body.message).toBe(message);
    expect(response.body.message).not.toContain('internal detail');
  });
});

describe('CORS and environment configuration', () => {
  const validEnvironment = {
    MONGO_URI: 'mongodb://db.example:27017/deploytrack',
    JWT_SECRET: 's'.repeat(32),
    PORT: '5000',
    NODE_ENV: 'test',
    CLIENT_URL: 'https://deploytrack.example',
  };

  test('allows the configured frontend origin and omits CORS access for an untrusted origin', async () => {
    const corsApp = app.createApp('https://deploytrack.example');
    const allowed = await request(corsApp)
      .get('/api/health')
      .set('Origin', 'https://deploytrack.example');
    const untrusted = await request(corsApp)
      .get('/api/health')
      .set('Origin', 'https://attacker.example');
    const localDefault = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');

    expect(allowed.headers['access-control-allow-origin']).toBe('https://deploytrack.example');
    expect(untrusted.status).toBe(200);
    expect(untrusted.headers['access-control-allow-origin']).toBeUndefined();
    expect(localDefault.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  test('validates required environment variables, MongoDB URI, and production origin', () => {
    expect(validateEnvironment(validEnvironment)).toMatchObject({
      port: 5000,
      mongoUri: validEnvironment.MONGO_URI,
      clientUrl: validEnvironment.CLIENT_URL,
    });
    expect(validateEnvironment({
      ...validEnvironment,
      NODE_ENV: 'production',
    }).clientUrl).toBe(validEnvironment.CLIENT_URL);
    expect(() => validateEnvironment({ ...validEnvironment, MONGO_URI: '' }))
      .toThrow('MONGO_URI is required');
    expect(() => validateEnvironment({ ...validEnvironment, MONGO_URI: 'https://db.example' }))
      .toThrow('MONGO_URI must be a valid MongoDB URI');
    expect(() => validateEnvironment({ ...validEnvironment, JWT_SECRET: 'weak' }))
      .toThrow('JWT_SECRET must be at least 32 bytes');
    expect(() => validateEnvironment({
      ...validEnvironment,
      NODE_ENV: 'production',
      CLIENT_URL: '',
    })).toThrow('CLIENT_URL is required in production');
    expect(() => validateEnvironment({
      ...validEnvironment,
      NODE_ENV: 'production',
      CLIENT_URL: 'http://localhost:5173',
    })).toThrow('CLIENT_URL must be a specific trusted origin');
    expect(() => validateEnvironment({ ...validEnvironment, CLIENT_URL: '*' }))
      .toThrow('CLIENT_URL must be a specific trusted origin');
  });

  test.each([
    [{ MONGO_URI: '' }, 'MONGO_URI is required', null],
    [{ JWT_SECRET: '' }, 'JWT_SECRET is required', null],
    [{ JWT_SECRET: 'weak' }, 'JWT_SECRET must be at least 32 bytes', null],
    [{ MONGO_URI: 'not-a-mongodb-uri' }, 'MONGO_URI must be a valid MongoDB URI', null],
    [
      { MONGO_URI: 'https://user:db-password@db.example' },
      'MONGO_URI must be a valid MongoDB URI',
      'db-password',
    ],
    [{ NODE_ENV: 'production', CLIENT_URL: '' }, 'CLIENT_URL is required in production', null],
  ])('prevents server startup with invalid configuration', (overrides, message, secret) => {
    const serverPath = path.join(__dirname, '..', 'server.js');
    const result = spawnSync(process.execPath, [serverPath], {
      cwd: path.dirname(serverPath),
      encoding: 'utf8',
      env: {
        ...process.env,
        ...validEnvironment,
        ...overrides,
      },
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
    if (secret) {
      expect(result.stderr).not.toContain(secret);
    }
  });

  test('ignores secret-bearing environment files but keeps the example template', () => {
    const ignoreRules = fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8');

    expect(ignoreRules).toContain('.env*');
    expect(ignoreRules).toContain('!.env.example');
  });
});

describe('service ownership', () => {
  test('creates and lists a service', async () => {
    const { response: registered } = await registerUser();
    const headers = authHeader(registered.body.token);
    const service = {
      _id: '507f191e810c19729de860ea',
      name: 'Payments',
      environment: 'prod',
      status: 'healthy',
      createdBy: user._id,
    };

    Service.create.mockResolvedValue(service);
    Service.find.mockReturnValue({
      sort: () => ({
        skip: () => ({
          limit: async () => [service],
        }),
      }),
    });
    Service.countDocuments.mockResolvedValue(1);

    const created = await request(app)
      .post('/api/services')
      .set(headers)
      .send({ name: 'Payments', environment: 'prod', status: 'healthy' });
    const listed = await request(app).get('/api/services').set(headers);

    expect(created.status).toBe(201);
    expect(created.body.data.name).toBe('Payments');
    expect(listed.status).toBe(200);
    expect(listed.body.data).toHaveLength(1);
  });

  test('returns 404 when a user tries to access another user service', async () => {
    Service.findOne.mockResolvedValue(null);

    const read = await request(app)
      .get('/api/services/507f191e810c19729de860ea')
      .set(authHeaderFor('507f1f77bcf86cd799439012'));

    expect(read.status).toBe(404);
    expect(Service.findOne).toHaveBeenCalledWith({
      _id: '507f191e810c19729de860ea',
      createdBy: '507f1f77bcf86cd799439012',
    });
  });

  test('rejects invalid service IDs', async () => {
    const response = await request(app)
      .get('/api/services/not-an-object-id')
      .set(authHeaderFor('507f1f77bcf86cd799439011'));

    expect(response.status).toBe(400);
    expect(Service.findOne).not.toHaveBeenCalled();
  });

  test('prevents reading, updating, or deleting another user service', async () => {
    const ownerA = '507f1f77bcf86cd799439011';
    const serviceId = '507f191e810c19729de860ea';
    const headers = authHeaderFor(ownerA);

    Service.findOne.mockResolvedValue(null);
    Service.findOneAndUpdate.mockResolvedValue(null);
    Service.findOneAndDelete.mockResolvedValue(null);

    const read = await request(app).get(`/api/services/${serviceId}`).set(headers);
    const update = await request(app)
      .put(`/api/services/${serviceId}`)
      .set(headers)
      .send({ name: 'Changed name' });
    const remove = await request(app).delete(`/api/services/${serviceId}`).set(headers);

    expect(read.status).toBe(404);
    expect(update.status).toBe(404);
    expect(remove.status).toBe(404);
    expect(Service.findOne).toHaveBeenCalledWith({ _id: serviceId, createdBy: ownerA });
    expect(Service.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: serviceId, createdBy: ownerA },
      { name: 'Changed name' },
      { new: true, runValidators: true }
    );
    expect(Service.findOneAndDelete).toHaveBeenCalledWith({
      _id: serviceId,
      createdBy: ownerA,
    });
  });

  test('lists only the authenticated user services and preserves pagination metadata', async () => {
    const ownerA = '507f1f77bcf86cd799439011';
    const ownerB = '507f1f77bcf86cd799439012';
    const services = [
      { _id: '507f191e810c19729de860ea', name: 'A service', createdBy: ownerA },
      { _id: '507f191e810c19729de860eb', name: 'B service', createdBy: ownerB },
    ];
    Service.find.mockImplementation((filter) => ({
      sort: () => ({
        skip: () => ({
          limit: async () => services.filter((service) => service.createdBy === filter.createdBy),
        }),
      }),
    }));
    Service.countDocuments.mockImplementation(async (filter) =>
      services.filter((service) => service.createdBy === filter.createdBy).length
    );

    const response = await request(app)
      .get('/api/services?page=1&limit=1&environment=prod&status=healthy&search=A')
      .set(authHeaderFor(ownerA));

    expect(response.status).toBe(200);
    expect(response.body.data.map((service) => service.name)).toEqual(['A service']);
    expect(response.body.page).toBe(1);
    expect(response.body.pages).toBe(1);
    expect(response.body.total).toBe(1);
    expect(Service.find).toHaveBeenCalledWith({
      createdBy: ownerA,
      environment: 'prod',
      status: 'healthy',
      name: { $regex: 'A', $options: 'i' },
    });
  });

  test.each([
    ['page=abc'],
    ['page=-1'],
    ['page=0'],
    ['page=1.5'],
    ['page=1000001'],
    ['limit=abc'],
    ['limit=-1'],
    ['limit=0'],
    ['limit=1.5'],
    ['limit=51'],
  ])('rejects invalid service pagination: %s', async (query) => {
    const response = await request(app)
      .get(`/api/services?${query}`)
      .set(authHeaderFor('507f1f77bcf86cd799439011'));

    expect(response.status).toBe(400);
    expect(Service.find).not.toHaveBeenCalled();
  });

  test.each([
    ['environment=production'],
    ['status=unknown'],
    [`search=${'x'.repeat(101)}`],
  ])('rejects invalid service filters: %s', async (query) => {
    const response = await request(app)
      .get(`/api/services?${query}`)
      .set(authHeaderFor('507f1f77bcf86cd799439011'));

    expect(response.status).toBe(400);
    expect(Service.find).not.toHaveBeenCalled();
  });

  test('validates search and returns accurate pagination metadata', async () => {
    const ownerA = '507f1f77bcf86cd799439011';
    const items = [{ _id: '507f191e810c19729de860ea', name: 'Payments' }];
    Service.find.mockReturnValue({
      sort: () => ({
        skip: (offset) => {
          expect(offset).toBe(1);
          return {
            limit: async (limit) => {
              expect(limit).toBe(1);
              return items;
            },
          };
        },
      }),
    });
    Service.countDocuments.mockResolvedValue(3);

    const response = await request(app)
      .get('/api/services?page=2&limit=1&search=Payments')
      .set(authHeaderFor(ownerA));

    expect(response.status).toBe(200);
    expect(response.body.page).toBe(2);
    expect(response.body.pages).toBe(3);
    expect(response.body.total).toBe(3);
  });

  test('deletes only deployments belonging to the deleted service and authenticated owner', async () => {
    const ownerA = '507f1f77bcf86cd799439011';
    const serviceId = '507f191e810c19729de860ea';
    Service.findOneAndDelete.mockResolvedValue({ _id: serviceId });
    Deployment.deleteMany.mockResolvedValue({ deletedCount: 1 });

    const response = await request(app)
      .delete(`/api/services/${serviceId}`)
      .set(authHeaderFor(ownerA));

    expect(response.status).toBe(200);
    expect(Deployment.deleteMany).toHaveBeenCalledWith({
      service: serviceId,
      deployedBy: ownerA,
    });
  });
});

describe('deployments and dashboard', () => {
  test('rejects invalid deployment status', async () => {
    const { response: registered } = await registerUser();
    const response = await request(app)
      .post('/api/deployments')
      .set(authHeader(registered.body.token))
      .send({
        service: '507f191e810c19729de860ea',
        version: 'v1.0.0',
        status: 'unknown',
      });

    expect(response.status).toBe(400);
  });

  test('prevents deployment creation for another user service', async () => {
    Service.findOne.mockResolvedValue(null);

    const response = await request(app)
      .post('/api/deployments')
      .set(authHeaderFor('507f1f77bcf86cd799439011'))
      .send({
        service: '507f191e810c19729de860ea',
        version: 'v1.0.0',
        status: 'success',
      });

    expect(response.status).toBe(404);
    expect(Service.findOne).toHaveBeenCalledWith({
      _id: '507f191e810c19729de860ea',
      createdBy: '507f1f77bcf86cd799439011',
    });
  });

  test('lists and deletes only deployments belonging to the authenticated user', async () => {
    const ownerA = '507f1f77bcf86cd799439011';
    const ownerB = '507f1f77bcf86cd799439012';
    const deploymentId = '507f191e810c19729de860ea';
    const deployments = [
      { _id: '507f191e810c19729de860eb', deployedBy: ownerA },
      { _id: '507f191e810c19729de860ed', deployedBy: ownerA },
      { _id: '507f191e810c19729de860ee', deployedBy: ownerA },
      { _id: '507f191e810c19729de860ec', deployedBy: ownerB },
    ];
    Deployment.find.mockImplementation((filter) => ({
      populate: () => ({
        sort: () => ({
          skip: (offset) => ({
            limit: async (limit) =>
              deployments
                .filter((item) => item.deployedBy === filter.deployedBy)
                .slice(offset, offset + limit),
          }),
        }),
      }),
    }));
    Deployment.countDocuments.mockImplementation(async (filter) =>
      deployments.filter((item) => item.deployedBy === filter.deployedBy).length
    );
    Deployment.findOneAndDelete.mockResolvedValue(null);

    const listed = await request(app)
      .get('/api/deployments?page=2&limit=1&service=507f191e810c19729de860ea&status=success')
      .set(authHeaderFor(ownerA));
    const removed = await request(app)
      .delete(`/api/deployments/${deploymentId}`)
      .set(authHeaderFor(ownerA));

    expect(listed.status).toBe(200);
    expect(listed.body.data).toHaveLength(1);
    expect(listed.body.data[0].deployedBy).toBe(ownerA);
    expect(listed.body.page).toBe(2);
    expect(listed.body.pages).toBe(3);
    expect(listed.body.total).toBe(3);
    expect(Deployment.find).toHaveBeenCalledWith({
      deployedBy: ownerA,
      service: '507f191e810c19729de860ea',
      status: 'success',
    });
    expect(removed.status).toBe(404);
    expect(Deployment.findOneAndDelete).toHaveBeenCalledWith({
      _id: deploymentId,
      deployedBy: ownerA,
    });
  });

  test.each([
    ['page=abc'],
    ['page=-1'],
    ['page=0'],
    ['page=1.5'],
    ['page=1000001'],
    ['limit=abc'],
    ['limit=-1'],
    ['limit=0'],
    ['limit=1.5'],
    ['limit=51'],
  ])('rejects invalid deployment pagination: %s', async (query) => {
    const response = await request(app)
      .get(`/api/deployments?${query}`)
      .set(authHeaderFor('507f1f77bcf86cd799439011'));

    expect(response.status).toBe(400);
    expect(Deployment.find).not.toHaveBeenCalled();
  });

  test.each([
    ['status=unknown'],
    ['service=not-an-object-id'],
  ])('rejects invalid deployment filters: %s', async (query) => {
    const response = await request(app)
      .get(`/api/deployments?${query}`)
      .set(authHeaderFor('507f1f77bcf86cd799439011'));

    expect(response.status).toBe(400);
    expect(Deployment.find).not.toHaveBeenCalled();
  });

  test('rejects invalid deployment service ObjectIds before querying MongoDB', async () => {
    const response = await request(app)
      .post('/api/deployments')
      .set(authHeaderFor('507f1f77bcf86cd799439011'))
      .send({
        service: 'not-an-object-id',
        version: 'v1.0.0',
        status: 'success',
      });

    expect(response.status).toBe(400);
    expect(Service.findOne).not.toHaveBeenCalled();
    expect(Deployment.create).not.toHaveBeenCalled();
  });

  test('rejects invalid deployment route ObjectIds before querying MongoDB', async () => {
    const response = await request(app)
      .delete('/api/deployments/not-an-object-id')
      .set(authHeaderFor('507f1f77bcf86cd799439011'));

    expect(response.status).toBe(400);
    expect(Deployment.findOneAndDelete).not.toHaveBeenCalled();
  });

  test('calculates dashboard summary values', async () => {
    const { response: registered } = await registerUser();
    Service.countDocuments
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);
    Deployment.countDocuments
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1);
    Deployment.find.mockReturnValue({
      populate: () => ({
        sort: () => ({
          limit: async () => [],
        }),
      }),
    });

    const response = await request(app)
      .get('/api/dashboard/summary')
      .set(authHeader(registered.body.token));

    expect(response.status).toBe(200);
    expect(response.body.data.totalServices).toBe(2);
    expect(response.body.data.totalDeployments).toBe(4);
    expect(response.body.data.failedDeployments).toBe(1);
    expect(response.body.data.successRate).toBe(75);
    expect(Service.countDocuments).toHaveBeenCalledWith({
      createdBy: user._id,
      status: 'healthy',
    });
    expect(Deployment.find).toHaveBeenCalledWith({ deployedBy: user._id });
  });
});
