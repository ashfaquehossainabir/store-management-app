// The API returns one row per day in the store's time zone, and only for days that had sales.
// These helpers fill the gaps so charts show a true, evenly spaced timeline.
const DAY = 86400000;
const toKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const fmt = (ms, options) => new Date(ms).toLocaleDateString(undefined, { timeZone: 'UTC', ...options });
const salesNote = (n) => (n === undefined ? '' : `${n} sale${n === 1 ? '' : 's'}`);

/** The last `count` days ending on `today` (YYYY-MM-DD). */
export function lastDays(rows, today, count) {
  const byDay = new Map(rows.map((r) => [r._id, r]));
  const end = Date.parse(today);
  return Array.from({ length: count }, (_, i) => {
    const ms = end - (count - 1 - i) * DAY;
    const key = toKey(ms);
    return {
      key,
      label: fmt(ms, count <= 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' }),
      title: fmt(ms, { weekday: 'short', day: 'numeric', month: 'short' }),
      value: byDay.get(key)?.revenue || 0,
      note: salesNote(byDay.get(key)?.salesCount),
    };
  });
}

/** Today hour by hour, from opening (8:00, or the first sale) to 20:00 or later if it is later. */
export function todayByHour(rows) {
  const byHour = new Map(rows.map((r) => [r._id, r]));
  const hours = rows.map((r) => r._id);
  const first = Math.min(8, ...hours);
  const last = Math.max(20, new Date().getHours(), ...hours);
  const name = (h) => new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric' });
  return Array.from({ length: last - first + 1 }, (_, i) => {
    const h = first + i;
    return { key: h, label: name(h), title: name(h), value: byHour.get(h)?.revenue || 0, note: salesNote(byHour.get(h)?.salesCount) };
  });
}

/** Daily up to 6 weeks, weekly up to 6 months, monthly beyond that. */
export function revenueTimeline(rows, from, to) {
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return { unit: 'day', points: [] };
  const days = Math.round((end - start) / DAY) + 1;
  const unit = days <= 42 ? 'day' : days <= 184 ? 'week' : 'month';
  const byDay = new Map(rows.map((r) => [r._id, r]));
  const buckets = new Map();

  for (let i = 0; i < days; i += 1) {
    const ms = start + i * DAY;
    const key = unit === 'month' ? toKey(ms).slice(0, 7) : unit === 'week' ? Math.floor(i / 7) : toKey(ms);
    if (!buckets.has(key)) buckets.set(key, { key, ms, value: 0, count: 0 });
    const row = byDay.get(toKey(ms));
    if (row) {
      const bucket = buckets.get(key);
      bucket.value += row.revenue;
      bucket.count += row.salesCount;
    }
  }

  const points = [...buckets.values()].map((b) => ({
    key: b.key,
    value: b.value,
    note: salesNote(b.count),
    label: fmt(b.ms, unit === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }),
    title:
      unit === 'month'
        ? fmt(b.ms, { month: 'long', year: 'numeric' })
        : `${unit === 'week' ? 'Week of ' : ''}${fmt(b.ms, { day: 'numeric', month: 'short', year: 'numeric' })}`,
  }));
  return { unit, points };
}
