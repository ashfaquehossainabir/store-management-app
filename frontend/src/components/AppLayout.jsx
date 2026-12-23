import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { MOBILE, TABLET, useMediaQuery } from '../hooks/useMediaQuery';
import AccountModal from './AccountModal';
import CommandSearch from './CommandSearch';
import ErrorBoundary from './ErrorBoundary';
import Sidebar from './Sidebar';
import Toaster from './Toaster';
import Topbar from './Topbar';
import { Loading } from './ui';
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
  const [searchOpen, setSearchOpen] = useState(false);
  const storeName = useSettings().settings.storeName || '';

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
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

      <div className="app-content">
        <Topbar {...shared} mobile={isMobile} onSearch={() => setSearchOpen(true)} />
        <ErrorBoundary key={pathname}><Suspense fallback={<Loading />}><Outlet /></Suspense></ErrorBoundary>
      </div>

      {isMobile && (
        <nav className="tabbar" aria-label="Quick navigation">
          {MOBILE_TABS.map(({ to, end, label, Icon, main }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `tab${main ? ' tab-main' : ''}${isActive ? ' active' : ''}`}><span className="tab-icon"><Icon size={21} strokeWidth={1.8} /></span>{label}</NavLink>
          ))}
          <button type="button" className="tab" onClick={() => setDrawerOpen(true)} aria-haspopup="true" aria-expanded={drawerOpen}>
            <span className="tab-icon"><Menu size={21} strokeWidth={1.8} /></span>More
          </button>
        </nav>
      )}

      {drawerOpen && (
        <div className="drawer" onClick={(e) => e.target === e.currentTarget && setDrawerOpen(false)}>
          <Sidebar {...shared} variant="drawer" onToggle={() => setDrawerOpen(false)} />
        </div>
      )}

      {searchOpen && <CommandSearch onClose={() => setSearchOpen(false)} />}
      <Toaster />
      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
    </div>
  );
}
