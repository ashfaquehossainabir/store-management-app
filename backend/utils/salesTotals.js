const Sale = require('../models/Sale');

const ZERO = { grossRevenue: 0, revenue: 0, refunded: 0, discount: 0, tax: 0, salesCount: 0, itemsSold: 0, cost: 0, profit: 0, marginPct: 0 };

/** Joins each sold line to its product and works out quantity, revenue and cost net of refunds. */
const LINE_STAGES = [
  { $unwind: '$items' },
  { $lookup: { from: 'products', localField: 'items.product', foreignField: '_id', as: 'prod' } },
  { $unwind: { path: '$prod', preserveNullAndEmptyArrays: true } },
  { $addFields: { lineQty: { $subtract: ['$items.quantity', { $ifNull: ['$items.refundedQuantity', 0] }] } } },
  {
    $addFields: {
      lineRevenue: { $multiply: ['$lineQty', '$items.price'] },
      // Sales made before cost was stored on the line fall back to the product's current cost.
      lineCost: { $multiply: ['$lineQty', { $ifNull: ['$items.cost', { $ifNull: ['$prod.costPrice', 0] }] }] },
    },
  },
  { $addFields: { lineProfit: { $subtract: ['$lineRevenue', '$lineCost'] } } },
];

async function salesTotals(match) {
  const [[sales], [lines]] = await Promise.all([
    Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          grossRevenue: { $sum: '$total' },
          refunded: { $sum: '$refundedAmount' },
          discount: { $sum: '$discount' },
          tax: { $sum: '$tax' },
          salesCount: { $sum: 1 },
        },
      },
    ]),
    Sale.aggregate([
      { $match: match },
      ...LINE_STAGES,
      { $group: { _id: null, itemsSold: { $sum: '$lineQty' }, lineRevenue: { $sum: '$lineRevenue' }, cost: { $sum: '$lineCost' } } },
    ]),
  ]);
  if (!sales) return { ...ZERO };
  const { _id, ...totals } = sales;
  const { itemsSold = 0, lineRevenue = 0, cost = 0 } = lines || {};
  const netSales = lineRevenue - totals.discount;
  const profit = netSales - cost;
  return {
    ...totals,
    revenue: totals.grossRevenue - totals.refunded,
    itemsSold,
    cost,
    profit,
    marginPct: netSales > 0 ? (profit / netSales) * 100 : 0,
  };
}

module.exports = { salesTotals, LINE_STAGES };
