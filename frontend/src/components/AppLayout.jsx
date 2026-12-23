import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { MOBILE, TABLET, useMediaQuery } from '../hooks/useMediaQuery';
import AccountModal from './AccountModal';
import Brand from './Brand';
import Sidebar from './Sidebar';
import ThemeToggle from './ThemeToggle';
import { Avatar } from './ui';
import { MOBILE_TABS } from './navigation';

const COLLAPSE_KEY = 'sf-sidebar-collapsed';

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}

export default function AppLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isMobile = useMediaQuery(MOBILE);
  const isTablet = useMediaQuery(TABLET);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [storeName, setStoreName] = useState('');

  useEffect(() => {
    api.get('/settings').then((res) => setStoreName(res.data.storeName || '')).catch(() => {});
    const onSaved = (e) => setStoreName(e.detail.storeName || '');
    window.addEventListener('sf-settings-saved', onSaved);
    return () => window.removeEventListener('sf-settings-saved', onSaved);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!isTablet) setDrawerOpen(false);
  }, [isTablet]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setDrawerOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !c;
    });
  };

  const openAccount = () => {
    setDrawerOpen(false);
    setAccountOpen(true);
  };
  const shared = { user, storeName, onOpenAccount: openAccount };

  return (
    <div className="app">
      {!isMobile && (
        <Sidebar
          {...shared}
          variant={isTablet || collapsed ? 'rail' : 'full'}
          toggleOpensDrawer={isTablet}
          onToggle={isTablet ? () => setDrawerOpen(true) : toggleCollapsed}
        />
      )}

      {isMobile && (
        <div className="topbar">
          <Brand storeName={storeName} />
          <ThemeToggle />
          <button type="button" className="topbar-account" onClick={openAccount} aria-haspopup="dialog" aria-label="Account settings"><Avatar name={user?.name} /></button>
        </div>
      )}

      <div className="app-content"><Outlet /></div>

      {isMobile && (
        <nav className="tabbar" aria-label="Quick navigation">
          {MOBILE_TABS.map(({ to, end, label, Icon }) => (
            <NavLink key={to} to={to} end={end} className="tab"><Icon size={21} strokeWidth={1.8} />{label}</NavLink>
          ))}
          <button type="button" className="tab" onClick={() => setDrawerOpen(true)} aria-haspopup="true" aria-expanded={drawerOpen}>
            <Menu size={21} strokeWidth={1.8} />More
          </button>
        </nav>
      )}

      {drawerOpen && (
        <div className="drawer" onClick={(e) => e.target === e.currentTarget && setDrawerOpen(false)}>
          <Sidebar {...shared} variant="drawer" onToggle={() => setDrawerOpen(false)} />
        </div>
      )}

      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
    </div>
  );
}
