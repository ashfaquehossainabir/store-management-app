const express = require('express');
const mongoose = require('mongoose');
const logActivity = require('../utils/logActivity');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.use(authorize('admin'));

/** Every collection as one JSON file. Password hashes are never included. */
router.get('/', async (req, res) => {
  const data = {};
  for (const name of mongoose.modelNames()) {
    const query = mongoose.model(name).find();
    data[name] = await (name === 'User' ? query.select('-password') : query).lean();
  }
  logActivity({ action: 'backup_download', entityType: 'backup', user: req.user });
  res.json({ app: 'StoreFlow', createdAt: new Date().toISOString(), data });
});

module.exports = router;
