const express = require('express');
const Product = require('../models/Product');
const Purchase = require('../models/Purchase');
const Sale = require('../models/Sale');
const StoreSettings = require('../models/StoreSettings');
const { DAY } = require('../utils/time');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const OVERDUE_DAYS = 7;
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const names = (docs, total) => docs.map((d) => d.name).join(', ') + (total > docs.length ? ` and ${total - docs.length} more` : '');

/** What needs attention right now, worked out live, so an alert goes away once it is dealt with. */
router.get('/', async (req, res) => {
  const manager = req.user.role !== 'cashier';
  const settings = await StoreSettings.findOne();
  const now = Date.now();
  const soon = new Date(now + (settings?.expiryAlertDays ?? 30) * DAY);
  const active = { isActive: true };
  const out = { ...active, stock: { $lte: 0 } };
  const low = { ...active, stock: { $gt: 0 }, $expr: { $lte: ['$stock', '$reorderLevel'] } };
  const expired = { ...active, stock: { $gt: 0 }, expiryDate: { $ne: null, $lt: new Date(now) } };
  const expiring = { ...active, stock: { $gt: 0 }, expiryDate: { $gte: new Date(now), $lte: soon } };

  const products = async (query) => {
    const [docs, total] = await Promise.all([Product.find(query).select('name').limit(3), Product.countDocuments(query)]);
    return { total, text: names(docs, total) };
  };
  const [outOf, lowOn, gone, going, pending, overdue] = await Promise.all([
    products(out), products(low), products(expired), products(expiring),
    manager ? Purchase.countDocuments({ status: 'pending' }) : 0,
    Sale.countDocuments({ dueAmount: { $gt: 0 }, status: 'completed', createdAt: { $lt: new Date(now - OVERDUE_DAYS * DAY) } }),
  ]);

  const items = [];
  const add = (total, item) => total > 0 && items.push({ count: total, ...item });
  add(outOf.total, { id: 'out', tone: 'bad', title: `${count(outOf.total, 'product')} out of stock`, detail: outOf.text, to: '/products?status=out' });
  add(gone.total, { id: 'expired', tone: 'bad', title: `${count(gone.total, 'product')} past expiry`, detail: gone.text, to: '/products?status=expiring' });
  add(lowOn.total, { id: 'low', tone: 'warn', title: `${count(lowOn.total, 'product')} running low`, detail: lowOn.text, to: '/products?status=low' });
  add(going.total, { id: 'expiring', tone: 'warn', title: `${count(going.total, 'product')} expiring soon`, detail: going.text, to: '/products?status=expiring' });
  add(overdue, { id: 'overdue', tone: 'warn', title: `${count(overdue, 'unpaid invoice')} over ${OVERDUE_DAYS} days old`, detail: 'Follow up with these customers', to: '/customers?owing=1' });
  add(pending, { id: 'pending', tone: 'info', title: `${count(pending, 'purchase order')} waiting`, detail: 'Receive the stock when it arrives', to: '/purchases' });
  res.json(items);
});

module.exports = router;
