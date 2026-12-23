/** Whole cents, so a balance can always be paid off exactly. */
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

module.exports = round2;
