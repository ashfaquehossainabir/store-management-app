const COLORS = ['var(--chart)', 'var(--share-2)', 'var(--gold)', 'var(--share-4)', 'var(--share-5)'];

/** How a total splits up: one bar plus a legend with the figures. rows: [{ label, value }] */
export default function ShareBar({ rows, formatValue }) {
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  if (total <= 0) return null;
  const color = (i) => COLORS[i % COLORS.length];
  return (
    <div className="share">
      <div className="share-bar" aria-hidden="true">
        {rows.filter((r) => r.value > 0).map((r) => <i key={r.label} style={{ flexGrow: r.value, background: color(rows.indexOf(r)) }} />)}
      </div>
      <ul>
        {rows.map((r, i) => (
          <li key={r.label}>
            <i style={{ background: color(i) }} aria-hidden="true" />
            <span className="truncate">{r.label}</span>
            <span className="subtle num">{Math.round((r.value / total) * 100)}%</span>
            <b className="num">{formatValue(r.value)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
