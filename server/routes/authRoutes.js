const router = require('express').Router();
const { register, login, getMe } = require('../controllers/authController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const createRateLimit = require('../middleware/rateLimit');
const { registerSchema, loginSchema } = require('../validators/authValidator');

const registrationRateLimit = createRateLimit({ windowMs: 60 * 60 * 1000, max: 15 });
const loginRateLimit = createRateLimit({ windowMs: 15 * 60 * 1000, max: 5 });

router.post('/register', registrationRateLimit, validate(registerSchema), register);
router.post('/login', loginRateLimit, validate(loginSchema), login);
router.get('/me', auth, getMe);

module.exports = router;