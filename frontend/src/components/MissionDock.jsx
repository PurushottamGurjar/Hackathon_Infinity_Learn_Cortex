import { useTheme } from '../themes/ThemeContext';

export default function MissionDock({
  mission,
  onStart,
  onDone,
  busy,
  realmNames,
  pathComplete = false,
}) {
  const { theme } = useTheme();

  if (!mission) return null;

  const isLocked = mission.status === 'locked';
  const isDone = mission.status === 'done';
  const showPathDone = pathComplete && isDone;

  let label = theme.tagline;
  let cta = theme.startVerb;
  if (isLocked) {
    label = theme.lockedHint;
    cta = 'Locked';
  } else if (showPathDone) {
    label = 'Path complete · head home';
    cta = 'Done';
  } else if (isDone) {
    label = `${theme.completeVerb} · revise anytime`;
    cta = 'Revise';
  } else {
    label = theme.nextLabel ?? 'Your next conquest';
  }

  const idx = Math.max(0, mission.id - 1);
  const names = realmNames ?? theme.realmNames;
  const realm = names?.[idx] ?? mission.title;

  function handleClick() {
    if (showPathDone) {
      onDone?.();
      return;
    }
    onStart?.(mission);
  }

  return (
    <footer className="dock">
      <div className="dock-info">
        <p className="dock-label">{label}</p>
        <h2 className="dock-title">
          {realm}
          {mission.title && realm !== mission.title ? `: ${mission.title}` : ''}
        </h2>
        <p className="dock-meta">{mission.reason}</p>
      </div>

      <button
        type="button"
        className="cta"
        disabled={isLocked || busy}
        onClick={handleClick}
      >
        {busy ? 'Journey…' : cta}
      </button>
    </footer>
  );
}
