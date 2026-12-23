const express = require('express');
const Product = require('../models/Product');
const Category = require('../models/Category');
const StoreSettings = require('../models/StoreSettings');
const StockAdjustment = require('../models/StockAdjustment');
const logActivity = require('../utils/logActivity');
const { DAY } = require('../utils/time');
const escapeRegex = require('../utils/escapeRegex');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const SORTS = {
  newest: { createdAt: -1 },
  name: { name: 1 },
  'price-low': { sellPrice: 1 },
  'price-high': { sellPrice: -1 },
  'stock-low': { stock: 1 },
};

/** Keeps the stock history complete whichever way the number was changed. */
function recordAdjustment({ product, previousStock, reason, user }) {
  const change = product.stock - previousStock;
  if (!change) return null;
  return StockAdjustment.create({
    product: product._id,
    productName: product.name,
    sku: product.sku,
    type: change > 0 ? 'increase' : 'decrease',
    quantityChange: change,
    previousStock,
    newStock: product.stock,
    reason: reason || '',
    adjustedBy: user._id,
    adjustedByName: user.name,
  });
}

async function statusFilter(status) {
  if (status === 'low') return { $expr: { $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$reorderLevel'] }] } };
  if (status === 'out') return { stock: { $lte: 0 } };
  if (status === 'expiring') {
    const settings = await StoreSettings.findOne();
    return { expiryDate: { $ne: null, $lte: new Date(Date.now() + (settings?.expiryAlertDays ?? 30) * DAY) } };
  }
  return {};
}

router.get('/', async (req, res) => {
  const { search, category, lowStock, status, page = 1, limit = 20 } = req.query;
  const sort = { ...(SORTS[req.query.sort] || SORTS.newest), _id: 1 };
  const query = {};
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    query.$or = [{ name: re }, { sku: re }, { barcode: re }];
  }
  if (category) query.category = category;
  if (lowStock === 'true') query.$expr = { $lte: ['$stock', '$reorderLevel'] };

  Object.assign(query, await statusFilter(status));

  if (req.query.export === 'true') {
    const items = await Product.find(query).select('-image').populate('category', 'name color').sort(sort);
    return res.json({ items, total: items.length, page: 1, pages: 1 });
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const [items, total] = await Promise.all([
    Product.find(query)
      .populate('category', 'name color')
      .sort(sort)
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Product.countDocuments(query),
  ]);

  res.json({ items, total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

/** Exact lookup for scanners: matches the barcode first, then the SKU. */
router.get('/code/:code', async (req, res) => {
  const code = req.params.code.trim();
  const product =
    (await Product.findOne({ barcode: code, isActive: true }).populate('category', 'name color')) ||
    (await Product.findOne({ sku: code.toUpperCase(), isActive: true }).populate('category', 'name color'));
  if (!product) return res.status(404).json({ message: `No product has the code ${code}` });
  res.json(product);
});

/** Adds new products and updates existing ones, matched by SKU. Good rows are saved even when others fail. */
router.post('/import', authorize('admin', 'manager'), async (req, res) => {
  const { rows } = req.body;
  if (!Array.isArray(rows) || rows.length === 0) return res.status(400).json({ message: 'The file has no products in it' });
  if (rows.length > 1000) return res.status(400).json({ message: 'Import up to 1,000 products at a time' });

  const categories = new Map((await Category.find()).map((c) => [c.name.toLowerCase(), c._id]));
  const result = { created: 0, updated: 0, errors: [] };

  for (const [index, row] of rows.entries()) {
    try {
      const sku = String(row.sku || '').trim().toUpperCase();
      if (!sku) throw new Error('SKU is missing');
      const values = {};
      for (const key of ['name', 'barcode', 'unit', 'description']) if (row[key]) values[key] = String(row[key]).trim();
      for (const key of ['costPrice', 'sellPrice', 'stock', 'reorderLevel']) {
        if (row[key] === undefined || row[key] === '') continue;
        const n = Number(row[key]);
        if (!(n >= 0)) throw new Error(`"${row[key]}" is not a valid number`);
        values[key] = n;
      }
      const categoryName = String(row.category || '').trim();
      if (categoryName) {
        const key = categoryName.toLowerCase();
        if (!categories.has(key)) categories.set(key, (await Category.create({ name: categoryName }))._id);
        values.category = categories.get(key);
      }
      const existing = await Product.findOne({ sku });
      const product = existing || new Product({ sku });
      const previousStock = existing ? existing.stock : 0;
      product.set(values);
      await product.save();
      await recordAdjustment({ product, previousStock, reason: 'CSV import', user: req.user });
      result[existing ? 'updated' : 'created'] += 1;
    } catch (err) {
      const message = err.name === 'ValidationError' ? Object.values(err.errors)[0].message : err.message;
      result.errors.push({ row: index + 2, message });
    }
  }
  await Category.fillColors();
  logActivity({ action: 'product_import', entityType: 'product', details: `${result.created} added, ${result.updated} updated`, user: req.user });
  res.json(result);
});

router.get('/:id', async (req, res) => {
  const product = await Product.findById(req.params.id).populate('category', 'name color');
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json(product);
});

router.post('/', authorize('admin', 'manager'), async (req, res) => {
  try {
    const product = await Product.create(req.body);
    res.status(201).json(product);
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ message: 'SKU already exists' });
    res.status(400).json({ message: err.message });
  }
});

router.put('/:id', authorize('admin', 'manager'), async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    const previousStock = product.stock;
    product.set(req.body);
    await product.save();
    await recordAdjustment({ product, previousStock, reason: 'Edited product', user: req.user });
    res.json(product);
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ message: 'SKU already exists' });
    res.status(400).json({ message: err.message });
  }
});

router.patch('/:id/stock', authorize('admin', 'manager'), async (req, res) => {
  try {
    const { adjustment, reason } = req.body;
    const change = Number(adjustment || 0);
    if (!change) return res.status(400).json({ message: 'Enter a non-zero quantity' });
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    const previousStock = product.stock;
    const next = previousStock + change;
    if (next < 0) return res.status(400).json({ message: 'Stock cannot go below zero' });
    product.stock = next;
    await product.save();

    await recordAdjustment({ product, previousStock, reason, user: req.user });

    res.json(product);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id', authorize('admin', 'manager'), async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json({ message: 'Product deleted' });
});

module.exports = router;
