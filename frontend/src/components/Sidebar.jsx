import { NavLink } from 'react-router-dom';
import { ChevronRight, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import Brand from './Brand';
import ThemeToggle from './ThemeToggle';
import { Avatar } from './ui';
import { navGroupsFor } from './navigation';

/**
 * variant: "full" (desktop), "rail" (icons only) or "drawer" (slides over the page).
 * onToggle collapses/expands on desktop, opens the drawer on tablet and closes it when open.
 */
export default function Sidebar({ variant, user, storeName, onToggle, toggleOpensDrawer, onOpenAccount }) {
  const rail = variant === 'rail';
  const ToggleIcon = variant === 'drawer' ? X : toggleOpensDrawer ? Menu : rail ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = variant === 'drawer' ? 'Close menu' : toggleOpensDrawer ? 'Open menu' : rail ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <aside className={`nav${rail ? ' rail' : ''}`}>
      <div className="nav-head">
        <Brand storeName={storeName} markOnly={rail} />
        <button type="button" className="nav-btn" onClick={onToggle} aria-label={toggleLabel} title={toggleLabel}>
          <ToggleIcon size={19} />
        </button>
      </div>

      <nav className="nav-scroll" aria-label="Main">
        {navGroupsFor(user?.role).map((group) => (
          <div className="nav-group" key={group.heading || 'main'}>
            {group.heading && !rail && <div className="nav-heading">{group.heading}</div>}
            {group.items.map(({ to, end, label, Icon }) => (
              <NavLink key={to} to={to} end={end} className="nav-link" title={rail ? label : undefined} aria-label={rail ? label : undefined}>
                <Icon size={19} strokeWidth={1.8} />
                {!rail && <span>{label}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* On larger screens the theme switch lives in the top bar. */}
      {variant === 'drawer' && <div className="nav-theme"><ThemeToggle labelled /></div>}

      <div className="nav-foot">
        <button type="button" className="nav-user" onClick={onOpenAccount} aria-haspopup="dialog" aria-label={`Account settings for ${user?.name}`} title="Account settings">
          <Avatar name={user?.name} />
          {!rail && (
            <>
              <span className="nav-user-text">
                <span className="nav-user-name truncate">{user?.name}</span>
                <span className="nav-user-role">{user?.role}</span>
              </span>
              <ChevronRight size={17} />
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
