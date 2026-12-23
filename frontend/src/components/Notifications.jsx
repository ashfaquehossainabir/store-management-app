import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, CalendarClock, ClipboardList, PackageX, PackageCheck, TrendingDown, Wallet } from 'lucide-react';
import api from '../api/axios';
import { useDismiss } from '../hooks/useDismiss';
import { EmptyState } from './ui';

const ICONS = { out: PackageX, low: TrendingDown, expired: CalendarClock, expiring: CalendarClock, overdue: Wallet, pending: ClipboardList };
const REFRESH = 5 * 60 * 1000;

export default function Notifications() {
  const { pathname } = useLocation();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));

  // Checked on every screen change as well, so an alert clears soon after it is dealt with.
  useEffect(() => {
    const load = () => api.get('/notifications').then((res) => setItems(res.data)).catch(() => {});
    load();
    const t = setInterval(load, REFRESH);
    return () => clearInterval(t);
  }, [pathname]);

  const urgent = items.some((i) => i.tone === 'bad');
  return (
    <div className="popover-host" ref={ref}>
      <button type="button" className="bar-btn" aria-haspopup="dialog" aria-expanded={open} aria-label={items.length ? `${items.length} alerts` : 'Alerts'} title="Alerts" onClick={() => setOpen((o) => !o)}>
        <Bell size={20} strokeWidth={1.8} />
        {items.length > 0 && <span className={`bar-dot${urgent ? ' bad' : ''}`}>{items.length}</span>}
      </button>
      {open && (
        <div className="popover alerts" role="dialog" aria-label="Alerts">
          <h2>Needs attention</h2>
          {items.length === 0 ? (
            <EmptyState compact icon={PackageCheck} title="All clear">Stock, payments and orders are in order.</EmptyState>
          ) : (
            <ul>
              {items.map((i) => {
                const Icon = ICONS[i.id] || Bell;
                return (
                  <li key={i.id}>
                    <Link to={i.to} onClick={() => setOpen(false)}>
                      <span className={`thumb ${i.tone}`}><Icon size={18} /></span>
                      <span><b>{i.title}</b><small>{i.detail}</small></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
