const mongoose = require('mongoose');

/** One cashier's time on the till, from the opening float to the counted cash at the end. */
const shiftSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, default: '' },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    openingFloat: { type: Number, required: true, min: 0 },
    openedAt: { type: Date, default: Date.now },
    closedAt: { type: Date, default: null },
    expectedCash: { type: Number, default: null },
    countedCash: { type: Number, default: null, min: 0 },
    difference: { type: Number, default: null },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

// A person can only have one register open at a time.
shiftSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { status: 'open' } });
shiftSchema.index({ openedAt: -1 });

module.exports = mongoose.model('Shift', shiftSchema);
