import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);
const THEME_KEY = 'sf-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';
const MODES = ['light', 'dark', 'system'];

function readMode() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return MODES.includes(saved) ? saved : 'light';
  } catch {
    return 'light';
  }
}

/** mode is what the person chose (light, dark or system); theme is what is on screen. */
export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(readMode);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(DARK_QUERY).matches);
  const theme = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  useEffect(() => {
    const mql = window.matchMedia(DARK_QUERY);
    const onSystemChange = (e) => setSystemDark(e.matches);
    // Keeps several open tabs in step.
    const onStorage = (e) => e.key === THEME_KEY && setMode(readMode());
    mql.addEventListener('change', onSystemChange);
    window.addEventListener('storage', onStorage);
    return () => {
      mql.removeEventListener('change', onSystemChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute('data-theme') === theme) return undefined;
    root.classList.add('theme-fade');
    root.setAttribute('data-theme', theme);
    const t = setTimeout(() => root.classList.remove('theme-fade'), 260);
    return () => clearTimeout(t);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch {
      /* ignore */
    }
  }, [mode]);

  const toggleTheme = () => setMode(theme === 'dark' ? 'light' : 'dark');

  return <ThemeContext.Provider value={{ theme, mode, setMode, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
