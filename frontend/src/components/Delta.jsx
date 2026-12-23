import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

/** Change against an earlier period, e.g. "12% vs yesterday". Shows nothing when there is no baseline. */
export default function Delta({ now, before, than }) {
  if (!(before > 0)) return <span className="delta">No sales {than} to compare</span>;
  const pct = Math.round(((now - before) / before) * 100);
  const Icon = pct < 0 ? ArrowDownRight : ArrowUpRight;
  return (
    <span className={`delta ${pct > 0 ? 'up' : pct < 0 ? 'down' : ''}`}>
      {pct !== 0 && <Icon size={16} strokeWidth={2.2} />}
      <b>{pct === 0 ? 'Level' : pct >= 1000 ? 'Over 10× up' : `${Math.abs(pct)}% ${pct > 0 ? 'up' : 'down'}`}</b> on {than}
    </span>
  );
}
