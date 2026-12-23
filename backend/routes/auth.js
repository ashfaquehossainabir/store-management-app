const express = require('express');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const logActivity = require('../utils/logActivity');
const { protect } = require('../middleware/auth');

const router = express.Router();

// First-time setup: register the initial admin only if no users exist yet.
router.post('/register', async (req, res) => {
  try {
    const count = await User.countDocuments();
    if (count > 0) {
      return res.status(403).json({ message: 'Registration is closed. Ask an admin to create your account.' });
    }
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }
    const user = await User.create({ name, email, password, role: 'admin', isMainAdmin: true });
    const token = generateToken(user);
    res.status(201).json({ token, user: user.toSafeObject() });
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ message: 'Email already in use' });
    res.status(400).json({ message: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) return res.status(401).json({ message: 'Invalid email or password' });
    if (!user.isActive) return res.status(403).json({ message: 'This account has been deactivated' });
    const match = await user.comparePassword(password);
    if (!match) return res.status(401).json({ message: 'Invalid email or password' });
    const token = generateToken(user);
    logActivity({ action: 'login', entityType: 'user', entityLabel: user.email, user });
    res.json({ token, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user.toSafeObject() });
});

// --- Self-service account settings (any signed-in role, own account only) ---

// Answers 400, not 401, on a wrong password: the client treats 401 as an expired session.
async function confirmPassword(req, res, password) {
  if (typeof password !== 'string' || !password) {
    res.status(400).json({ message: 'Enter your current password' });
    return null;
  }
  const user = await User.findById(req.user._id).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    res.status(400).json({ message: 'Current password is incorrect' });
    return null;
  }
  return user;
}

function accountError(res, err) {
  if (err.code === 11000) return res.status(400).json({ message: 'Email already in use' });
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors)[0].message });
  }
  return res.status(500).json({ message: err.message });
}

router.patch('/me', protect, async (req, res) => {
  try {
    const { name } = req.body;
    if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ message: 'Name is required' });
    req.user.name = name;
    await req.user.save();
    res.json({ user: req.user.toSafeObject() });
  } catch (err) {
    accountError(res, err);
  }
});

router.patch('/me/email', protect, async (req, res) => {
  try {
    const { email, currentPassword } = req.body;
    if (typeof email !== 'string' || !email.trim()) return res.status(400).json({ message: 'Email is required' });
    const user = await confirmPassword(req, res, currentPassword);
    if (!user) return;
    const previous = user.email;
    user.email = email;
    if (user.isModified('email')) {
      await user.save();
      logActivity({ action: 'account_email_change', entityType: 'user', entityLabel: user.email, details: `was ${previous}`, user });
    }
    res.json({ user: user.toSafeObject() });
  } catch (err) {
    accountError(res, err);
  }
});

router.patch('/me/password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }
    const user = await confirmPassword(req, res, currentPassword);
    if (!user) return;
    user.password = newPassword;
    await user.save();
    logActivity({ action: 'account_password_change', entityType: 'user', entityLabel: user.email, user });
    res.json({ message: 'Password changed' });
  } catch (err) {
    accountError(res, err);
  }
});

router.delete('/me', protect, async (req, res) => {
  try {
    if (req.user.isMainAdmin) return res.status(400).json({ message: 'The main admin cannot be deleted' });
    const user = await confirmPassword(req, res, req.body.currentPassword);
    if (!user) return;
    await user.deleteOne();
    logActivity({ action: 'account_delete', entityType: 'user', entityLabel: user.email, user });
    res.json({ message: 'Account deleted' });
  } catch (err) {
    accountError(res, err);
  }
});

router.get('/setup-status', async (req, res) => {
  const count = await User.countDocuments();
  res.json({ needsSetup: count === 0 });
});

module.exports = router;
