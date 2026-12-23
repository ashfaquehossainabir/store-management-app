const express = require('express');
const Shift = require('../models/Shift');
const CashEntry = require('../models/CashEntry');
const logActivity = require('../utils/logActivity');
const { summarise } = require('../utils/register');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const isManager = (user) => user.role === 'admin' || user.role === 'manager';
const readAmount = (value) => (value === '' || value === null || value === undefined ? NaN : Number(value));

router.get('/current', async (req, res) => {
  const shift = await Shift.findOne({ user: req.user._id, status: 'open' });
  res.json(shift ? await summarise(shift) : null);
});

// Managers see every register; a cashier sees only their own.
router.get('/', async (req, res) => {
  const query = isManager(req.user) ? {} : { user: req.user._id };
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = 15;
  const [items, total] = await Promise.all([
    Shift.find(query).sort({ openedAt: -1 }).skip((page - 1) * limit).limit(limit),
    Shift.countDocuments(query),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

router.get('/:id', async (req, res) => {
  const shift = await Shift.findById(req.params.id);
  if (!shift || (!isManager(req.user) && !shift.user.equals(req.user._id))) return res.status(404).json({ message: 'Register not found' });
  res.json(await summarise(shift));
});

router.post('/open', async (req, res) => {
  const openingFloat = readAmount(req.body.openingFloat);
  if (!(openingFloat >= 0)) return res.status(400).json({ message: 'Enter the cash in the drawer, or 0' });
  try {
    const shift = await Shift.create({ user: req.user._id, userName: req.user.name, openingFloat });
    res.status(201).json(await summarise(shift));
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ message: 'Your register is already open' });
    throw err;
  }
});

router.post('/movement', async (req, res) => {
  const { type, note } = req.body;
  const amount = readAmount(req.body.amount);
  if (!['in', 'out'].includes(type)) return res.status(400).json({ message: 'Choose cash in or cash out' });
  if (!(amount > 0)) return res.status(400).json({ message: 'Enter an amount above zero' });
  const shift = await Shift.findOne({ user: req.user._id, status: 'open' });
  if (!shift) return res.status(400).json({ message: 'Open your register first' });
  if (type === 'out' && amount > (await summarise(shift)).expectedCash) return res.status(400).json({ message: 'There is not that much cash in the drawer' });
  await CashEntry.create({ shift: shift._id, type, amount: type === 'in' ? amount : -amount, label: note || '' });
  res.status(201).json(await summarise(shift));
});

router.post('/close', async (req, res) => {
  const countedCash = readAmount(req.body.countedCash);
  if (!(countedCash >= 0)) return res.status(400).json({ message: 'Enter the cash you counted' });
  const shift = await Shift.findOne({ user: req.user._id, status: 'open' });
  if (!shift) return res.status(400).json({ message: 'Your register is not open' });
  const { expectedCash } = await summarise(shift);
  shift.set({
    status: 'closed',
    closedAt: new Date(),
    expectedCash,
    countedCash,
    difference: Math.round((countedCash - expectedCash) * 100) / 100,
    note: req.body.note || '',
  });
  await shift.save();
  logActivity({ action: 'register_close', entityType: 'shift', entityLabel: shift.userName, details: `difference ${shift.difference.toFixed(2)}`, user: req.user });
  res.json(await summarise(shift));
});

module.exports = router;
