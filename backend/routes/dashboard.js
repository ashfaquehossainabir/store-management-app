const express = require('express');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Customer = require('../models/Customer');
const Expense = require('../models/Expense');
const StoreSettings = require('../models/StoreSettings');
const { salesTotals } = require('../utils/salesTotals');
const { timeZoneOf, dayKey, dayRange, startOfDay, addDays, mongoZone, DAY } = require('../utils/time');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const LIVE = { status: { $ne: 'cancelled' } };
const NET = { $subtract: ['$total', '$refundedAmount'] };

router.get('/summary', async (req, res) => {
  const tz = timeZoneOf(req);
  const timezone = mongoZone(tz);
  const now = new Date();
  const today = dayKey(now, tz);
  const monthStart = `${today.slice(0, 7)}-01`;
  const dayOfMonth = Number(today.slice(8));
  const lastMonthStart = `${addDays(monthStart, -1).slice(0, 7)}-01`;
  const month = dayRange(monthStart, today, tz);
  // Compare like with like: yesterday up to this time, last month up to this day.
  const yesterday = { $gte: startOfDay(addDays(today, -1), tz), $lt: new Date(now.getTime() - DAY) };
  const lastMonthEnd = [addDays(lastMonthStart, dayOfMonth - 1), addDays(monthStart, -1)].sort()[0];
  const manager = req.user.role !== 'cashier';

  const sum = async (createdAt) => {
    const [row] = await Sale.aggregate([
      { $match: { ...LIVE, createdAt } },
      { $group: { _id: null, revenue: { $sum: NET }, count: { $sum: 1 } } },
    ]);
    return row || { revenue: 0, count: 0 };
  };

  const [todayAgg, yesterdayAgg, monthAgg, lastMonthAgg, hourly, daily, payments, topProducts, recentSales, due, lowStockCount, outOfStockCount, totalProducts, totalCustomers, settings] =
    await Promise.all([
      sum(dayRange(today, today, tz)),
      sum(yesterday),
      sum(month),
      sum(dayRange(lastMonthStart, lastMonthEnd, tz)),
      Sale.aggregate([
        { $match: { ...LIVE, createdAt: dayRange(today, today, tz) } },
        { $group: { _id: { $hour: { date: '$createdAt', timezone } }, revenue: { $sum: NET }, salesCount: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Sale.aggregate([
        { $match: { ...LIVE, createdAt: dayRange(addDays(today, -29), today, tz) } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone } }, revenue: { $sum: NET }, salesCount: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Sale.aggregate([
        { $match: { ...LIVE, createdAt: month } },
        { $group: { _id: '$paymentMethod', revenue: { $sum: NET }, count: { $sum: 1 } } },
        { $sort: { revenue: -1 } },
      ]),
      Sale.aggregate([
        { $match: { ...LIVE, createdAt: dayRange(addDays(today, -29), today, tz) } },
        { $unwind: '$items' },
        { $group: { _id: '$items.name', quantitySold: { $sum: { $subtract: ['$items.quantity', '$items.refundedQuantity'] } }, revenue: { $sum: '$items.total' } } },
        { $sort: { quantitySold: -1 } },
        { $limit: 5 },
      ]),
      Sale.find(LIVE).sort({ createdAt: -1 }).limit(8),
      Sale.aggregate([{ $match: { ...LIVE, dueAmount: { $gt: 0 } } }, { $group: { _id: null, amount: { $sum: '$dueAmount' }, count: { $sum: 1 } } }]),
      Product.countDocuments({ isActive: true, $expr: { $lte: ['$stock', '$reorderLevel'] } }),
      Product.countDocuments({ isActive: true, stock: { $lte: 0 } }),
      Product.countDocuments({ isActive: true }),
      Customer.countDocuments(),
      StoreSettings.findOne(),
    ]);

  let profit = null;
  if (manager) {
    const [totals, [spent]] = await Promise.all([
      salesTotals({ ...LIVE, createdAt: month }),
      Expense.aggregate([{ $match: { date: month } }, { $group: { _id: null, amount: { $sum: '$amount' } } }]),
    ]);
    const expenses = spent?.amount || 0;
    profit = { gross: totals.profit, expenses, net: totals.profit - expenses };
  }

  res.json({
    today,
    todayRevenue: todayAgg.revenue,
    todaySales: todayAgg.count,
    yesterdayRevenue: yesterdayAgg.revenue,
    monthRevenue: monthAgg.revenue,
    monthSales: monthAgg.count,
    lastMonthRevenue: lastMonthAgg.revenue,
    dailyGoal: settings?.dailyGoal || 0,
    profit,
    due: { amount: due[0]?.amount || 0, count: due[0]?.count || 0 },
    totalProducts,
    lowStockCount,
    outOfStockCount,
    totalCustomers,
    hourly,
    daily,
    payments,
    recentSales,
    topProducts,
  });
});

router.get('/low-stock', async (req, res) => {
  const products = await Product.find({ $expr: { $lte: ['$stock', '$reorderLevel'] }, isActive: true })
    .select('-image')
    .populate('category', 'name color')
    .sort({ stock: 1 })
    .limit(50);
  res.json(products);
});

module.exports = router;
