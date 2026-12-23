const Shift = require('../models/Shift');
const CashEntry = require('../models/CashEntry');

/**
 * Notes a cash movement on the person's open register. Does nothing when they
 * have no register open, so shops that don't use the feature are unaffected.
 */
async function recordCash({ user, type, amount, label = '', expense = null, session = null }) {
  if (!amount) return null;
  const shift = await Shift.findOne({ user: user._id, status: 'open' }).session(session);
  if (!shift) return null;
  const [entry] = await CashEntry.create([{ shift: shift._id, type, amount, label, expense }], { session });
  return entry;
}

/** Cash kept from a sale: what was handed over, less any change and earlier refunds. */
const cashHeldFor = (sale) =>
  sale.paymentMethod === 'cash' ? Math.max(0, Math.min(sale.amountPaid, sale.total) - (sale.refundedAmount || 0)) : 0;

async function summarise(shift) {
  const entries = await CashEntry.find({ shift: shift._id }).sort({ createdAt: -1 });
  const totals = { sale: 0, payment: 0, refund: 0, in: 0, out: 0, expense: 0 };
  entries.forEach((e) => { totals[e.type] += e.amount; });
  const moved = Object.values(totals).reduce((sum, n) => sum + n, 0);
  return { shift, entries, totals, expectedCash: Math.round((shift.openingFloat + moved) * 100) / 100 };
}

module.exports = { recordCash, cashHeldFor, summarise };
