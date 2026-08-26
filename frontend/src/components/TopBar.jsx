import ThemePicker from './ThemePicker';
import { useTheme } from '../themes/ThemeContext';
import { useAuth } from '../auth/AuthContext';

export default function TopBar({ student }) {
  const { theme } = useTheme();
  const { logout } = useAuth();

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          {theme.emoji}
        </span>
        <div className="brand-text">
          <span className="brand-name">{theme.brandName ?? 'Cortex'}</span>
          <span className="brand-theme">{theme.name}</span>
        </div>
      </div>

      <div className="student">
        <p className="student-name">{student.name}</p>
        <p className="student-goal">{student.goal}</p>
      </div>

      <div className="streak" title="Study streak">
        <span className="streak-fire" aria-hidden="true">
          🔥
        </span>
        <span>{student.streak ?? 0}d</span>
      </div>

      <ThemePicker />

      {/* <button type="button" className="logout-btn" onClick={logout}>
        Log out
      </button> */}
    </header>
  );
}
