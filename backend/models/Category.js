const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    description: { type: String, trim: true, default: '' },
    color: { type: String, enum: ['', 'good', 'info', 'warn', 'violet', 'bad'], default: '' },
  },
  { timestamps: true }
);

const COLORS = ['good', 'info', 'warn', 'violet', 'bad'];

/** Gives categories without a colour one each, in turn, so neighbours look different at the till. */
categorySchema.statics.fillColors = async function fillColors() {
  const missing = await this.find({ color: { $in: [null, ''] } }).sort({ name: 1 });
  const used = await this.countDocuments({ color: { $nin: [null, ''] } });
  for (const [i, category] of missing.entries()) {
    await this.updateOne({ _id: category._id }, { color: COLORS[(used + i) % COLORS.length] });
  }
};

module.exports = mongoose.model('Category', categorySchema);
