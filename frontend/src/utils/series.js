// The API returns one row per UTC day and only for days that had sales.
// These helpers fill the gaps so charts show a true, evenly spaced timeline.
const DAY = 86400000;
const toKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const fmt = (ms, options) => new Date(ms).toLocaleDateString(undefined, { timeZone: 'UTC', ...options });
const salesNote = (n) => (n === undefined ? '' : `${n} sale${n === 1 ? '' : 's'}`);

export function lastSevenDays(rows) {
  const byDay = new Map(rows.map((r) => [r._id, r]));
  const today = Date.parse(toKey(Date.now()));
  return Array.from({ length: 7 }, (_, i) => {
    const ms = today - (6 - i) * DAY;
    const key = toKey(ms);
    return {
      key,
      label: fmt(ms, { weekday: 'short' }),
      title: fmt(ms, { weekday: 'short', day: 'numeric', month: 'short' }),
      value: byDay.get(key)?.revenue || 0,
    };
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
