import { useTheme } from '../themes/ThemeContext';

export default function ThemePicker() {
  const { theme, themes, setTheme } = useTheme();

  return (
    <div className="theme-picker" role="group" aria-label="World theme">
      {themes.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`theme-chip ${theme.id === t.id ? 'is-active' : ''}`}
          title={t.name}
          aria-pressed={theme.id === t.id}
          onClick={() => setTheme(t.id)}
        >
          <span className="theme-chip-emoji" aria-hidden="true">
            {t.emoji}
          </span>
          <span className="theme-chip-name">{t.name}</span>
        </button>
      ))}
    </div>
  );
}
