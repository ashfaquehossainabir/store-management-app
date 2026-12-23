import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Package, Receipt, Search, UserRound } from 'lucide-react';
import { createPortal } from 'react-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { useSettings } from '../hooks/useSettings';
import { navGroupsFor } from './navigation';

/** Jump to any product, customer, invoice or screen from the keyboard. */
export default function CommandSearch({ onClose }) {
  const { user } = useAuth();
  const { money } = useSettings();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query.trim(), 180);
  const [found, setFound] = useState(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (debounced.length < 2) { setFound(null); return undefined; }
    let live = true;
    api.get('/search', { params: { q: debounced } }).then((res) => live && setFound(res.data)).catch(() => {});
    return () => { live = false; };
  }, [debounced]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = navGroupsFor(user?.role).flatMap((g) => g.items).filter((p) => p.label.toLowerCase().includes(q));
    const list = [
      { name: 'Products', items: (found?.products || []).map((p) => ({ key: p._id, Icon: Package, title: p.name, sub: `${p.sku}, ${p.stock} ${p.unit} in stock`, side: money(p.sellPrice), to: `/products?search=${encodeURIComponent(p.sku)}` })) },
      { name: 'Customers', items: (found?.customers || []).map((c) => ({ key: c._id, Icon: UserRound, title: c.name, sub: c.phone, to: `/customers/${c._id}` })) },
      { name: 'Invoices', items: (found?.invoices || []).map((s) => ({ key: s._id, Icon: Receipt, title: s.invoiceNumber, sub: s.customerName, side: money(s.total), to: `/invoices/${s._id}` })) },
      { name: 'Go to', items: pages.map((p) => ({ key: p.to, Icon: p.Icon, title: p.label, to: p.to })) },
    ];
    return list.filter((g) => g.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, found, user?.role]);
  const flat = groups.flatMap((g) => g.items);

  useEffect(() => setActive(0), [query, found]);
  useEffect(() => { document.getElementById(`cmd-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const go = (item) => { onClose(); navigate(item.to); };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (flat.length ? (i + (e.key === 'ArrowDown' ? 1 : -1) + flat.length) % flat.length : 0));
    }
    if (e.key === 'Enter' && flat[active]) go(flat[active]);
  };

  return createPortal(
    <div className="modal-overlay command-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="command" role="dialog" aria-modal="true" aria-label="Search the store" onKeyDown={onKeyDown}>
        <div className="command-input">
          <Search size={19} />
          <input
            autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products, customers, invoices…"
            role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant={flat[active] ? `cmd-${active}` : undefined} aria-label="Search"
          />
          <button type="button" className="btn btn-sm" onClick={onClose}>Close</button>
        </div>
        <div className="command-list" id="cmd-list" role="listbox">
          {flat.length === 0 && <p className="command-none muted">Nothing matches “{query}”.</p>}
          {groups.map((g) => (
            <div key={g.name} role="group" aria-label={g.name}>
              <div className="command-group">{g.name}</div>
              {g.items.map((item) => {
                const i = flat.indexOf(item);
                return (
                  <button key={item.key} id={`cmd-${i}`} type="button" role="option" aria-selected={i === active} tabIndex={-1} className="command-item" onMouseMove={() => setActive(i)} onClick={() => go(item)}>
                    <item.Icon size={18} strokeWidth={1.8} />
                    <span className="truncate"><b>{item.title}</b>{item.sub && <small>{item.sub}</small>}</span>
                    {item.side && <span className="num">{item.side}</span>}
                    {i === active && <CornerDownLeft size={15} className="command-enter" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
