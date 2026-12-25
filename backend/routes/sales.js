const express = require('express');
const mongoose = require('mongoose');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Customer = require('../models/Customer');
const Counter = require('../models/Counter');
const StoreSettings = require('../models/StoreSettings');
const logActivity = require('../utils/logActivity');
const round2 = require('../utils/round');
const escapeRegex = require('../utils/escapeRegex');
const { recordCash, cashHeldFor } = require('../utils/register');
const { timeZoneOf, startOfDay, addDays, isDayKey } = require('../utils/time');
const { protect, authorize } = require('../middleware/auth');
const { sendDocument, money, currencyPrefix, formatDate, titleCase } = require('../utils/pdf');

const router = express.Router();
router.use(protect);

async function getSettings() {
  let settings = await StoreSettings.findOne();
  if (!settings) settings = await StoreSettings.create({});
  return settings;
}

/** Undoes a sale: whatever has not already been refunded goes back to stock, and off the customer's totals. */
async function reverseSale(sale, user, session) {
  for (const item of sale.items) {
    const quantity = item.quantity - (item.refundedQuantity || 0);
    if (item.product && quantity > 0) {
      await Product.findByIdAndUpdate(item.product, { $inc: { stock: quantity } }, { session });
    }
  }
  if (sale.customer) {
    const spent = sale.total - (sale.refundedAmount || 0);
    await Customer.findByIdAndUpdate(sale.customer, { $inc: { totalPurchases: -1, totalSpent: -spent } }, { session });
  }
  await recordCash({ user, type: 'refund', amount: -cashHeldFor(sale), label: sale.invoiceNumber, session });
}

router.get('/', async (req, res) => {
  const { search, status, paymentStatus, from, to, page = 1, limit = 20 } = req.query;
  const query = {};
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    query.$or = [{ invoiceNumber: re }, { customerName: re }, { customerPhone: re }];
  }
  if (status) query.status = status;
  if (paymentStatus) query.paymentStatus = paymentStatus;
  const tz = timeZoneOf(req);
  const created = {};
  if (isDayKey(from)) created.$gte = startOfDay(from, tz);
  if (isDayKey(to)) created.$lt = startOfDay(addDays(to, 1), tz);
  if (created.$gte || created.$lt) query.createdAt = created;

  if (req.query.export === 'true') {
    const items = await Sale.find(query).sort({ createdAt: -1 }).limit(5000);
    return res.json({ items, total: items.length, page: 1, pages: 1 });
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const [items, total] = await Promise.all([
    Sale.find(query).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum),
    Sale.countDocuments(query),
  ]);

  res.json({ items, total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

router.get('/:id', async (req, res) => {
  const sale = await Sale.findById(req.params.id);
  if (!sale) return res.status(404).json({ message: 'Invoice not found' });
  res.json(sale);
});

router.post('/', authorize('admin', 'manager', 'cashier'), async (req, res) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const {
        customer,
        customerName,
        customerPhone,
        items,
        discount = 0,
        discountType = 'flat',
        taxRate = 0,
        shipping = 0,
        amountPaid,
        paymentMethod = 'cash',
        notes,
      } = req.body;

      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('At least one item is required');
      }

      const settings = await getSettings();
      const saleItems = [];
      let subtotal = 0;

      for (const line of items) {
        const product = await Product.findById(line.product).session(session);
        if (!product) throw new Error(`Product not found: ${line.name || line.product}`);
        const qty = Number(line.quantity) || 0;
        if (qty <= 0) throw new Error(`Invalid quantity for ${product.name}`);
        if (product.stock < qty) throw new Error(`Insufficient stock for ${product.name} (available: ${product.stock})`);

        const price = line.price !== undefined ? Number(line.price) : product.sellPrice;
        const lineTotal = round2(price * qty);
        subtotal += lineTotal;

        product.stock -= qty;
        await product.save({ session });

        saleItems.push({
          product: product._id,
          name: product.name,
          sku: product.sku,
          price,
          cost: product.costPrice,
          quantity: qty,
          total: lineTotal,
        });
      }

      subtotal = round2(subtotal);
      const discountAmount = Math.min(subtotal, round2(discountType === 'percent' ? (subtotal * Number(discount || 0)) / 100 : discount || 0));
      const taxable = Math.max(0, subtotal - discountAmount);
      const taxAmount = round2((taxable * Number(taxRate || 0)) / 100);
      const total = Math.max(0, round2(taxable + taxAmount + Number(shipping || 0)));
      const paid = amountPaid !== undefined && amountPaid !== null ? Number(amountPaid) : total;
      const due = Math.max(0, round2(total - paid));
      const paymentStatus = due <= 0 ? 'paid' : paid > 0 ? 'partial' : 'due';

      const seq = await Counter.nextSequence('invoice');
      const invoiceNumber = `${settings.invoicePrefix || 'INV-'}${String(seq).padStart(5, '0')}`;

      let customerDoc = null;
      if (customer) {
        customerDoc = await Customer.findById(customer).session(session);
        if (customerDoc) {
          customerDoc.totalPurchases += 1;
          customerDoc.totalSpent += total;
          await customerDoc.save({ session });
        }
      }

      const [sale] = await Sale.create(
        [
          {
            invoiceNumber,
            customer: customerDoc ? customerDoc._id : null,
            customerName: customerDoc ? customerDoc.name : customerName || 'Walk-in Customer',
            customerPhone: customerDoc ? customerDoc.phone : customerPhone || '',
            items: saleItems,
            subtotal,
            discount: discountAmount,
            discountType,
            tax: taxAmount,
            taxRate,
            shipping,
            total,
            amountPaid: paid,
            dueAmount: due,
            paymentMethod,
            paymentStatus,
            cashier: req.user._id,
            cashierName: req.user.name,
            notes,
          },
        ],
        { session }
      );

      await recordCash({ user: req.user, type: 'sale', amount: cashHeldFor(sale), label: sale.invoiceNumber, session });
      result = sale;
    });

    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ message: err.message });
  } finally {
    session.endSession();
  }
});

router.patch('/:id/payment', authorize('admin', 'manager', 'cashier'), async (req, res) => {
  try {
    const { amountPaid, method = 'cash' } = req.body;
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ message: 'Invoice not found' });
    const paid = Number(amountPaid);
    if (Number.isNaN(paid) || paid < 0) return res.status(400).json({ message: 'Invalid amount' });
    const received = Math.min(paid, sale.total) - Math.min(sale.amountPaid, sale.total);
    sale.amountPaid = paid;
    sale.dueAmount = Math.max(0, round2(sale.total - paid));
    sale.paymentStatus = sale.dueAmount <= 0 ? 'paid' : paid > 0 ? 'partial' : 'due';
    await sale.save();
    if (method === 'cash') await recordCash({ user: req.user, type: 'payment', amount: received, label: sale.invoiceNumber });
    res.json(sale);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.patch('/:id/void', authorize('admin', 'manager'), async (req, res) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const sale = await Sale.findById(req.params.id).session(session);
      if (!sale) throw new Error('Invoice not found');
      if (sale.status === 'cancelled') throw new Error('Invoice already cancelled');

      await reverseSale(sale, req.user, session);
      sale.status = 'cancelled';
      await sale.save({ session });
      result = sale;
    });
    logActivity({ action: 'sale_void', entityType: 'sale', entityLabel: result.invoiceNumber, user: req.user });
    res.json(result);
  } catch (err) {
    res.status(400).json({ message: err.message });
  } finally {
    session.endSession();
  }
});

router.post('/:id/refund', authorize('admin', 'manager'), async (req, res) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const sale = await Sale.findById(req.params.id).session(session);
      if (!sale) throw new Error('Invoice not found');
      if (sale.status === 'cancelled') throw new Error('Cannot refund a voided invoice');
      if (sale.status === 'refunded') throw new Error('Invoice is already fully refunded');

      const { lines, reason } = req.body;
      if (!Array.isArray(lines) || lines.length === 0) {
        throw new Error('Select at least one item to refund');
      }

      const refundItems = [];
      let amount = 0;

      for (const line of lines) {
        const idx = Number(line.index);
        const qty = Number(line.quantity);
        const item = sale.items[idx];
        if (!item) throw new Error('Invalid line item');
        if (!qty || qty <= 0) continue;
        const alreadyRefunded = item.refundedQuantity || 0;
        const available = item.quantity - alreadyRefunded;
        if (qty > available) throw new Error(`Cannot refund more than ${available} of "${item.name}"`);

        item.refundedQuantity = alreadyRefunded + qty;
        const lineTotal = round2(item.price * qty);
        amount += lineTotal;

        refundItems.push({
          product: item.product,
          name: item.name,
          sku: item.sku,
          price: item.price,
          quantity: qty,
          total: lineTotal,
        });

        if (item.product) {
          await Product.findByIdAndUpdate(item.product, { $inc: { stock: qty } }, { session });
        }
      }

      if (refundItems.length === 0) throw new Error('Select at least one item to refund');

      const cashBefore = cashHeldFor(sale);
      sale.refundedAmount = (sale.refundedAmount || 0) + amount;
      sale.refunds.push({
        items: refundItems,
        amount,
        reason: reason || '',
        refundedBy: req.user._id,
        refundedByName: req.user.name,
        createdAt: new Date(),
      });

      const fullyRefunded = sale.items.every((it) => (it.refundedQuantity || 0) >= it.quantity);
      if (fullyRefunded) sale.status = 'refunded';

      await sale.save({ session });
      await recordCash({ user: req.user, type: 'refund', amount: cashHeldFor(sale) - cashBefore, label: sale.invoiceNumber, session });

      if (sale.customer) {
        await Customer.findByIdAndUpdate(sale.customer, { $inc: { totalSpent: -amount } }, { session });
      }

      result = sale;
    });
    logActivity({
      action: 'sale_refund',
      entityType: 'sale',
      entityLabel: result.invoiceNumber,
      details: `${result.refunds[result.refunds.length - 1].amount.toFixed(2)} refunded`,
      user: req.user,
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ message: err.message });
  } finally {
    session.endSession();
  }
});

router.delete('/:id', authorize('admin', 'manager'), async (req, res) => {
  const session = await mongoose.startSession();
  try {
    let deletedId;
    let deletedInvoiceNumber;
    await session.withTransaction(async () => {
      const sale = await Sale.findById(req.params.id).session(session);
      if (!sale) throw new Error('Invoice not found');
      deletedInvoiceNumber = sale.invoiceNumber;

      // Only restore stock / customer totals if the sale was still active —
      // a voided sale already had its stock restored when it was cancelled.
      if (sale.status !== 'cancelled') {
        await reverseSale(sale, req.user, session);
      }

      await sale.deleteOne({ session });
      deletedId = sale._id;
    });
    res.json({ message: 'Invoice deleted', _id: deletedId });
    logActivity({ action: 'sale_delete', entityType: 'sale', entityLabel: deletedInvoiceNumber, user: req.user });
  } catch (err) {
    res.status(400).json({ message: err.message });
  } finally {
    session.endSession();
  }
});

router.get('/:id/pdf', async (req, res) => {
  const sale = await Sale.findById(req.params.id);
  if (!sale) return res.status(404).json({ message: 'Invoice not found' });
  const settings = await getSettings();
  const customer = sale.customer ? await Customer.findById(sale.customer) : null;
  const symbol = currencyPrefix(settings);
  const cash = (n) => money(n, symbol);

  let status = { paid: { label: 'PAID', tone: 'good' }, partial: { label: 'PARTIALLY PAID', tone: 'warn' }, due: { label: 'DUE', tone: 'bad' } }[sale.paymentStatus];
  if (sale.status !== 'completed') status = { label: sale.status.toUpperCase(), tone: 'bad' };

  const totals = [{ label: 'Subtotal', value: cash(sale.subtotal) }];
  if (sale.discount > 0) totals.push({ label: 'Discount', value: cash(-sale.discount) });
  if (sale.tax > 0) totals.push({ label: `Tax (${sale.taxRate}%)`, value: cash(sale.tax) });
  if (sale.shipping > 0) totals.push({ label: 'Shipping', value: cash(sale.shipping) });
  totals.push({ label: 'Total', value: cash(sale.total), strong: true });
  totals.push({ label: 'Amount Paid', value: cash(sale.amountPaid) });
  if (sale.refundedAmount > 0) totals.push({ label: 'Refunded', value: cash(sale.refundedAmount) });
  if (sale.dueAmount > 0) totals.push({ label: 'Balance Due', value: cash(sale.dueAmount), due: true });

  sendDocument(res, settings, {
    title: 'INVOICE',
    number: sale.invoiceNumber,
    status,
    party: {
      heading: 'BILLED TO',
      name: sale.customerName,
      phone: sale.customerPhone || customer?.phone,
      address: customer?.address,
      email: customer?.email,
    },
    details: [
      ['Invoice date', formatDate(sale.createdAt)],
      ['Payment method', titleCase(sale.paymentMethod)],
      ...(sale.cashierName ? [['Served by', sale.cashierName]] : []),
    ],
    columns: [
      { label: '#', width: 30 },
      { label: 'ITEM', width: 250 },
      { label: 'PRICE', width: 90, align: 'right' },
      { label: 'QTY', width: 45, align: 'right' },
      { label: 'TOTAL', width: 100, align: 'right' },
    ],
    rows: sale.items.map((it, i) => [i + 1, it.sku ? `${it.name}\nSKU: ${it.sku}` : it.name, cash(it.price), it.quantity, cash(it.total)]),
    totals,
    notes: sale.notes,
    footer: settings.receiptFooter || 'Thank you for your business',
  });
});

module.exports = router;
