import { useTheme } from '../context/ThemeContext';

/** Sun and moon switch: the knob slides to the active icon. With `labelled` it becomes a menu row naming the current mode. */
export default function ThemeToggle({ labelled = false }) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark mode" title={dark ? 'Switch to light mode' : 'Switch to dark mode'} className={`theme-btn${labelled ? ' labelled' : ''}`} onClick={toggleTheme}>
      {labelled && <span>{dark ? 'Dark mode' : 'Light mode'}</span>}
      <span className="theme-track" aria-hidden="true">
        <span className="theme-knob" />
        <svg className="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4.6" fill="currentColor" stroke="none" />
          <path d="M12 1.9v2.2M12 19.9v2.2M1.9 12h2.2M19.9 12h2.2M4.86 4.86l1.55 1.55M17.59 17.59l1.55 1.55M4.86 19.14l1.55-1.55M17.59 6.41l1.55-1.55" />
        </svg>
        <svg className="icon-moon" viewBox="0 0 24 24" fill="currentColor">
          <path d="M20.6 14.7A9 9 0 1 1 9.3 3.4a.7.7 0 0 1 .9.9 7.4 7.4 0 0 0 9.5 9.5.7.7 0 0 1 .9.9z" />
          <path d="M17.2 2.8l.75 1.95 1.95.75-1.95.75-.75 1.95-.75-1.95-1.95-.75 1.95-.75z" />
        </svg>
      </span>
    </button>
  );
}
