const mongoose = require('mongoose');

/** Every movement of cash in or out of an open register. Money out is negative. */
const cashEntrySchema = new mongoose.Schema(
  {
    shift: { type: mongoose.Schema.Types.ObjectId, ref: 'Shift', required: true, index: true },
    type: { type: String, enum: ['sale', 'payment', 'refund', 'in', 'out', 'expense'], required: true },
    amount: { type: Number, required: true },
    label: { type: String, default: '' },
    expense: { type: mongoose.Schema.Types.ObjectId, ref: 'Expense', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CashEntry', cashEntrySchema);
