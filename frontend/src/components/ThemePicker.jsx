import { useTheme } from '../context/ThemeContext';

const OPTIONS = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['system', 'Auto'],
];

function Preview({ tone }) {
  return <span className={`preview ${tone}`}><i /><b /><b /><b /></span>;
}

/** Light / Dark / Auto as small previews of the app. Auto follows the device. */
export default function ThemePicker() {
  const { mode, setMode } = useTheme();
  return (
    <div className="theme-picker" role="radiogroup" aria-label="Appearance">
      {OPTIONS.map(([value, label]) => (
        <label key={value} className="theme-card">
          <input type="radio" name="theme" value={value} checked={mode === value} onChange={() => setMode(value)} />
          <span className="theme-card-art" aria-hidden="true">
            {value === 'system' ? <><Preview tone="light" /><Preview tone="dark" /></> : <Preview tone={value} />}
          </span>
          <span className="theme-card-name">{label}</span>
        </label>
      ))}
    </div>
  );
}
