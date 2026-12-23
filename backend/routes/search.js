const express = require('express');
const Product = require('../models/Product');
const Customer = require('../models/Customer');
const Sale = require('../models/Sale');
const escapeRegex = require('../utils/escapeRegex');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ products: [], customers: [], invoices: [] });
  const re = new RegExp(escapeRegex(q), 'i');
  const [products, customers, invoices] = await Promise.all([
    Product.find({ $or: [{ name: re }, { sku: re }, { barcode: re }] }).select('name sku stock unit sellPrice').limit(5),
    Customer.find({ $or: [{ name: re }, { phone: re }, { email: re }] }).select('name phone').limit(5),
    Sale.find({ $or: [{ invoiceNumber: re }, { customerName: re }] }).select('invoiceNumber customerName total createdAt').sort({ createdAt: -1 }).limit(5),
  ]);
  res.json({ products, customers, invoices });
});

module.exports = router;
