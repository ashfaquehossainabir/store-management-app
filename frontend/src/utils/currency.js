/** Rounds to whole cents, the same way the API does. */
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function formatMoney(value, symbol = '$') {
  const n = Number(value) || 0;
  return `${symbol}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
