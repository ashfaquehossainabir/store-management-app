/** tone colours the icon tile: blue by default, or good, violet, info. */
export default function StatCard({ label, value, sub, icon: Icon, tone = '', featured = false }) {
  return (
    <div className={`stat${featured ? ' featured' : ''}`}>
      <div className="stat-label">{label}</div>
      {Icon && <span className={`stat-icon ${tone}`} aria-hidden="true"><Icon size={20} /></span>}
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}
