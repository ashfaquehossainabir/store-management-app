// The browser sends its time zone with every request, so "today" means the store's
// day even when the API runs on a server in another country.
const DAY = 86400000;

function timeZoneOf(req) {
  const tz = req.get('X-Timezone');
  if (!tz) return undefined;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
}

function partsIn(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date);
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

/** Calendar day in the given zone, as YYYY-MM-DD. */
function dayKey(date, timeZone) {
  const p = partsIn(date, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

/** The instant a YYYY-MM-DD day begins in the given zone. */
function startOfDay(key, timeZone) {
  const wanted = Date.parse(`${key}T00:00:00Z`);
  if (Number.isNaN(wanted)) return null;
  let guess = wanted;
  // Two passes settle the offset, including on days when the clocks change.
  for (let i = 0; i < 2; i += 1) {
    const p = partsIn(new Date(guess), timeZone);
    guess += wanted - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  }
  return new Date(guess);
}

function addDays(key, days) {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** Start of the first day up to (not including) the start of the day after the last. */
function dayRange(fromKey, toKey, timeZone) {
  return { $gte: startOfDay(fromKey, timeZone), $lt: startOfDay(addDays(toKey, 1), timeZone) };
}

const isDayKey = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(value));

/** Mongo date expressions need a zone name; fall back to the server's own. */
const mongoZone = (timeZone) => timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

module.exports = { timeZoneOf, dayKey, startOfDay, addDays, dayRange, isDayKey, mongoZone, DAY };
