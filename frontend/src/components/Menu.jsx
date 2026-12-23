import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDismiss } from '../hooks/useDismiss';

/** A button that opens a short list. items: [{ label, icon, to | onClick }]; falsy items are skipped. */
export default function Menu({ button, items, className = 'btn', label }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <div className="popover-host" ref={ref}>
      <button type="button" className={className} aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((o) => !o)}>{button}</button>
      {open && (
        <div className="popover menu" role="menu" onClick={() => setOpen(false)}>
          {items.filter(Boolean).map(({ label: text, icon: Icon, to, onClick }) =>
            to ? (
              <Link key={text} role="menuitem" to={to}><Icon size={17} />{text}</Link>
            ) : (
              <button key={text} role="menuitem" type="button" onClick={onClick}><Icon size={17} />{text}</button>
            )
          )}
        </div>
      )}
    </div>
  );
}
