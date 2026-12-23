const express = require('express');
const mongoose = require('mongoose');
const Expense = require('../models/Expense');
const CashEntry = require('../models/CashEntry');
const Shift = require('../models/Shift');
const escapeRegex = require('../utils/escapeRegex');
const logActivity = require('../utils/logActivity');
const { recordCash } = require('../utils/register');
const { timeZoneOf, dayKey, dayRange, startOfDay, isDayKey } = require('../utils/time');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.use(authorize('admin', 'manager'));

router.get('/', async (req, res) => {
  const tz = timeZoneOf(req);
  const { search, category, from, to } = req.query;
  const query = {};
  if (search) query.description = new RegExp(escapeRegex(search), 'i');
  if (category) query.category = String(category);
  if (isDayKey(from) && isDayKey(to)) query.date = dayRange(from, to, tz);

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = req.query.export === 'true' ? 5000 : 15;
  const [items, total, byCategory] = await Promise.all([
    Expense.find(query).sort({ date: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Expense.countDocuments(query),
    Expense.aggregate([{ $match: query }, { $group: { _id: '$category', amount: { $sum: '$amount' }, count: { $sum: 1 } } }, { $sort: { amount: -1 } }]),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit), byCategory, amount: byCategory.reduce((sum, c) => sum + c.amount, 0) });
});

function readBody(req) {
  const { date, category, description, amount, paymentMethod, fromRegister } = req.body;
  const tz = timeZoneOf(req);
  return {
    date: startOfDay(isDayKey(date) ? date : dayKey(new Date(), tz), tz),
    category: String(category || 'Other'),
    description,
    amount: Number(amount),
    paymentMethod: paymentMethod || 'cash',
    fromRegister: Boolean(fromRegister) && (paymentMethod || 'cash') === 'cash',
  };
}

/** The register entry of an expense can only change while that register is still open. */
async function releaseEntry(expense, session) {
  const entry = await CashEntry.findOne({ expense: expense._id }).session(session);
  if (!entry) return;
  const shift = await Shift.findById(entry.shift).session(session);
  if (shift?.status === 'closed') throw new Error('This was paid from a register that is now closed, so it can no longer be changed');
  await entry.deleteOne({ session });
}

async function saveWithEntry(req, res, expense, status) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      if (!expense.isNew) await releaseEntry(expense, session);
      expense.set(readBody(req));
      await expense.save({ session });
      if (expense.fromRegister) {
        const entry = await recordCash({ user: req.user, type: 'expense', amount: -expense.amount, label: expense.description, expense: expense._id, session });
        if (!entry) throw new Error('Open your cash register first, or untick "Paid from the register"');
      }
    });
    res.status(status).json(expense);
  } catch (err) {
    res.status(400).json({ message: err.name === 'ValidationError' ? Object.values(err.errors)[0].message : err.message });
  } finally {
    session.endSession();
  }
}

router.post('/', (req, res) => saveWithEntry(req, res, new Expense({ recordedBy: req.user._id, recordedByName: req.user.name }), 201));

router.put('/:id', async (req, res) => {
  const expense = await Expense.findById(req.params.id);
  if (!expense) return res.status(404).json({ message: 'Expense not found' });
  return saveWithEntry(req, res, expense, 200);
});

router.delete('/:id', async (req, res) => {
  const expense = await Expense.findById(req.params.id);
  if (!expense) return res.status(404).json({ message: 'Expense not found' });
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await releaseEntry(expense, session);
      await expense.deleteOne({ session });
    });
    logActivity({ action: 'expense_delete', entityType: 'expense', entityLabel: expense.description, details: expense.amount.toFixed(2), user: req.user });
    res.json({ message: 'Expense deleted' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  } finally {
    session.endSession();
  }
});

module.exports = router;
