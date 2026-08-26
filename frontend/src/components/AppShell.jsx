import ILSidebar from './ILSidebar';
// import TopBar from './TopBar';
import WorldBackground from './WorldBackground';
import { useTheme } from '../themes/ThemeContext';
// import { useAuth } from '../auth/AuthContext';

/**
 * Shared OneApp chrome.
 * Pass hideTopBar on Home to drop brand/streak/theme strip.
 */
export default function AppShell({ children, panel = true, hideTopBar = false }) {
  const { theme } = useTheme();
  // const { user } = useAuth();

  // Top bar student strip (brand, streak, theme picker, logout) — hidden for now
  // const student = {
  //   name: user?.name || 'Learner',
  //   goal: user?.goal || 'JEE Advanced - Rank target 1000',
  //   streak: user?.streak ?? 0,
  // };

  return (
    <div className={`app theme-root theme-${theme.id} has-il-shell`}>
      <ILSidebar />
      <div className={`il-stage${hideTopBar || !panel ? ' il-stage-notop' : ''}`}>
        <WorldBackground />
        {/* <TopBar student={student} /> */}
        {panel ? (
          <section className="il-panel home-panel">{children}</section>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
