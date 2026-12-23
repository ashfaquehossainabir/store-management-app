import { useState } from 'react';
import { MOBILE, useMediaQuery } from '../hooks/useMediaQuery';

function niceScale(max) {
  const rough = (max || 1) / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= rough) * pow;
  const count = Math.ceil((max || 1) / step - 1e-9);
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

const formatTick = (n, compact) =>
  n.toLocaleString(undefined, compact ? { notation: 'compact', maximumFractionDigits: 1 } : { maximumFractionDigits: 2 });

/** Single-series column chart. data: [{ key, label, title, value, note }]. highlightLast makes the latest column stand out. */
export default function ColumnChart({ data, formatValue, symbol = '', caption, highlightLast = false }) {
  const [active, setActive] = useState(null);
  const isMobile = useMediaQuery(MOBILE);
  const ticks = niceScale(Math.max(...data.map((d) => d.value), 0));
  const top = ticks[ticks.length - 1];
  const tickText = ticks.map((t) => symbol + formatTick(t, top >= 10000));
  const every = Math.ceil(data.length / (isMobile ? 5 : 10));
  const point = active === null ? null : data[active];
  const position = active === null ? 0 : (active + 0.5) / data.length;

  return (
    <div className={`chart${highlightLast ? ' has-current' : ''}`} onMouseLeave={() => setActive(null)}>
      <div className="chart-axis" aria-hidden="true">
        <span className="chart-sizer">{tickText[tickText.length - 1]}</span>
        {ticks.map((t, i) => <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>{tickText[i]}</span>)}
      </div>
      <div className="chart-plot">
        {ticks.map((t) => <i key={t} className="chart-line" style={{ bottom: `${(t / top) * 100}%` }} />)}
        <div className="chart-cols" role="group" aria-label={caption}>
          {data.map((d, i) => (
            <button
              key={d.key}
              type="button"
              className="chart-col"
              aria-label={`${d.title}: ${formatValue(d.value)}${d.note ? `, ${d.note}` : ''}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(i)}
            >
              <span className="chart-bar" style={{ height: d.value > 0 ? `max(3px, ${(d.value / top) * 100}%)` : 0 }} />
              {i % every === 0 && <span className="chart-label" aria-hidden="true">{d.label}</span>}
            </button>
          ))}
        </div>
        {point && (
          <div className="chart-tip" style={{ left: `${position * 100}%`, transform: `translateX(-${position * 100}%)` }}>
            <strong>{formatValue(point.value)}</strong>
            <span>{point.title}{point.note ? `, ${point.note}` : ''}</span>
          </div>
        )}
      </div>
    </div>
  );
}
