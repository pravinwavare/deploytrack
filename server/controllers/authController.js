const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ALGORITHM, ISSUER, AUDIENCE } = require('../config/jwt');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '1d',
    algorithm: ALGORITHM,
    issuer: ISSUER,
    audience: AUDIENCE,
  });

const userData = (u) => ({ id: u._id, name: u.name, email: u.email });

exports.register = async (req, res) => {
  const { name, email, password } = req.body;

  const exists = await User.findOne({ email });
  if (exists) {
    return res.status(409).json({ success: false, message: 'Email already registered' });
  }

  const hashed = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, password: hashed });

  res.status(201).json({ success: true, token: signToken(user._id), user: userData(user) });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
  const match = user && (await bcrypt.compare(password, user.password));
  if (!match) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }

  res.json({ success: true, token: signToken(user._id), user: userData(user) });
};

exports.getMe = async (req, res) => {
  res.json({ success: true, data: userData(req.user) });
};