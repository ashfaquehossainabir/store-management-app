const express = require('express');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Expense = require('../models/Expense');
const { salesTotals, LINE_STAGES } = require('../utils/salesTotals');
const { timeZoneOf, dayKey, dayRange, addDays, isDayKey, mongoZone, DAY } = require('../utils/time');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.use(authorize('admin', 'manager'));

const LIVE = { status: { $ne: 'cancelled' } };
const NET = { $subtract: ['$total', '$refundedAmount'] };

router.get('/summary', async (req, res) => {
  const tz = timeZoneOf(req);
  const today = dayKey(new Date(), tz);
  const to = isDayKey(req.query.to) ? req.query.to : today;
  const from = isDayKey(req.query.from) && req.query.from <= to ? req.query.from : `${to.slice(0, 7)}-01`;
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  const range = dayRange(from, to, tz);
  const before = dayRange(addDays(from, -days), addDays(from, -1), tz);
  const match = { ...LIVE, createdAt: range };

  const spent = (date) =>
    Expense.aggregate([{ $match: { date } }, { $group: { _id: '$category', amount: { $sum: '$amount' } } }, { $sort: { amount: -1 } }]);

  const [totals, previous, expenses, previousExpenses, daily, byCashier, byPayment, [items]] = await Promise.all([
    salesTotals(match),
    salesTotals({ ...LIVE, createdAt: before }),
    spent(range),
    spent(before),
    Sale.aggregate([
      { $match: match },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: mongoZone(tz) } }, revenue: { $sum: NET }, salesCount: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Sale.aggregate([{ $match: match }, { $group: { _id: '$cashierName', revenue: { $sum: NET }, salesCount: { $sum: 1 } } }, { $sort: { revenue: -1 } }]),
    Sale.aggregate([{ $match: match }, { $group: { _id: '$paymentMethod', revenue: { $sum: NET }, count: { $sum: 1 } } }, { $sort: { revenue: -1 } }]),
    Sale.aggregate([
      { $match: match },
      ...LINE_STAGES,
      { $lookup: { from: 'categories', localField: 'prod.category', foreignField: '_id', as: 'cat' } },
      { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
      {
        $facet: {
          byCategory: [
            { $group: { _id: { $ifNull: ['$cat.name', 'Uncategorized'] }, revenue: { $sum: '$lineRevenue' }, profit: { $sum: '$lineProfit' }, qty: { $sum: '$lineQty' } } },
            { $sort: { revenue: -1 } },
          ],
          topProducts: [
            { $group: { _id: '$items.name', qty: { $sum: '$lineQty' }, revenue: { $sum: '$lineRevenue' }, profit: { $sum: '$lineProfit' } } },
            { $sort: { qty: -1 } },
            { $limit: 10 },
          ],
        },
      },
    ]),
  ]);

  const total = (rows) => rows.reduce((sum, r) => sum + r.amount, 0);
  res.json({
    range: { from, to },
    totals: { ...totals, expenses: total(expenses), netProfit: totals.profit - total(expenses) },
    previous: { revenue: previous.revenue, salesCount: previous.salesCount, netProfit: previous.profit - total(previousExpenses) },
    daily,
    byCashier,
    byPayment,
    expenses,
    byCategory: items?.byCategory || [],
    topProducts: items?.topProducts || [],
  });
});

/** What the stock on the shelves is worth, and what hasn't sold lately. */
router.get('/inventory', async (req, res) => {
  const soldSince = new Date(Date.now() - 30 * DAY);
  const [byCategory, soldIds] = await Promise.all([
    Product.aggregate([
      { $match: { isActive: true } },
      { $lookup: { from: 'categories', localField: 'category', foreignField: '_id', as: 'cat' } },
      {
        $group: {
          _id: { $ifNull: [{ $first: '$cat.name' }, 'Uncategorized'] },
          products: { $sum: 1 },
          units: { $sum: '$stock' },
          cost: { $sum: { $multiply: ['$stock', '$costPrice'] } },
          retail: { $sum: { $multiply: ['$stock', '$sellPrice'] } },
        },
      },
      { $sort: { cost: -1 } },
    ]),
    Sale.distinct('items.product', { ...LIVE, createdAt: { $gte: soldSince } }),
  ]);
  const slow = await Product.find({ isActive: true, stock: { $gt: 0 }, _id: { $nin: soldIds }, createdAt: { $lt: soldSince } })
    .select('name sku stock unit costPrice')
    .limit(100)
    .lean();
  const sum = (key) => byCategory.reduce((n, c) => n + c[key], 0);
  res.json({
    totals: { products: sum('products'), units: sum('units'), cost: sum('cost'), retail: sum('retail') },
    byCategory,
    slow: slow.map((p) => ({ ...p, value: p.stock * p.costPrice })).sort((a, b) => b.value - a.value).slice(0, 10),
  });
});

module.exports = router;
