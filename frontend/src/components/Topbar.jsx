import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Package, Plus, Search, ShoppingCart, UserPlus, Coins, Wallet } from 'lucide-react';
import api from '../api/axios';
import { useSettings } from '../hooks/useSettings';
import Brand from './Brand';
import Menu from './Menu';
import Notifications from './Notifications';
import ThemeToggle from './ThemeToggle';
import { Avatar } from './ui';

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** Whether this person's cash register is open, with a shortcut to it. */
function RegisterStatus() {
  const { pathname } = useLocation();
  const { money } = useSettings();
  const [register, setRegister] = useState(undefined);

  useEffect(() => {
    const load = () => api.get('/shifts/current').then((res) => setRegister(res.data)).catch(() => {});
    load();
    window.addEventListener('sf-register-changed', load);
    return () => window.removeEventListener('sf-register-changed', load);
  }, [pathname]);

  if (register === undefined) return null;
  return (
    <Link to="/register" className={`register-pill${register ? ' open' : ''}`} title="Cash register">
      <Coins size={17} strokeWidth={1.8} />
      {register ? <>Drawer <b className="mono">{money(register.expectedCash)}</b></> : 'Register closed'}
    </Link>
  );
}

export default function Topbar({ mobile, user, storeName, onSearch, onOpenAccount }) {
  const canManage = user?.role !== 'cashier';
  const account = (
    <button type="button" className="bar-account" onClick={onOpenAccount} aria-haspopup="dialog" aria-label="Account settings" title="Account settings"><Avatar name={user?.name} /></button>
  );

  if (mobile) {
    return (
      <header className="topbar topbar-mobile">
        <Brand storeName={storeName} />
        <button type="button" className="bar-btn" onClick={onSearch} aria-label="Search the store"><Search size={20} strokeWidth={1.8} /></button>
        <Notifications />
        {account}
      </header>
    );
  }
  return (
    <header className="topbar">
      <button type="button" className="bar-search" onClick={onSearch} aria-haspopup="dialog">
        <Search size={17} /><span className="truncate">Search the store</span><kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      <div className="bar-end">
        <RegisterStatus />
        <Menu
          label="Add new"
          className="bar-btn"
          button={<Plus size={21} strokeWidth={1.8} />}
          items={[
            { label: 'New sale', icon: ShoppingCart, to: '/pos' },
            canManage && { label: 'New product', icon: Package, to: '/products?new=1' },
            canManage && { label: 'New customer', icon: UserPlus, to: '/customers?new=1' },
            canManage && { label: 'New expense', icon: Wallet, to: '/expenses?new=1' },
          ]}
        />
        <Notifications />
        <ThemeToggle />
        {account}
      </div>
    </header>
  );
}
