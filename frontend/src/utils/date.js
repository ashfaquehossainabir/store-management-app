/** Local calendar date as YYYY-MM-DD, so "today" is right in every time zone. */
export function toInputDate(value) {
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toInputDate(d);
}

export const formatDate = (d) => new Date(d).toLocaleDateString(undefined, { dateStyle: 'medium' });
export const formatDateTime = (d) => new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export const formatTime = (d) => new Date(d).toLocaleTimeString(undefined, { timeStyle: 'short' });
