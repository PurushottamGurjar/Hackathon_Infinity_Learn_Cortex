import { useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from '../themes/ThemeContext';

const TRAVELER_EMOJI = {
  horse: '🏇',
  rocket: '🚀',
  lion: '🦁',
  ninja: '🥷',
  drone: '🛸',
  scarab: '🪲',
  learner: '🎓',
};

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

/**
 * Single traveler on the mission path.
 * Disappears before the destination node; facing is locked (no mid-ride flips).
 * Rockets with orient:'path' rotate to follow the path tangent.
 */
export default function Traveler({ pathD, progress, segmentProgress = 0, visible }) {
  const { theme } = useTheme();
  const pathRef = useRef(null);
  const faceLocked = useRef(null);
  const [pos, setPos] = useState({ x: 0, y: 0, faceRight: true, angle: -90 });

  const orientPath = theme.traveler?.orient === 'path';

  // Reset locked facing when a new ride starts
  useLayoutEffect(() => {
    if (!visible) faceLocked.current = null;
  }, [visible]);

  useLayoutEffect(() => {
    const el = pathRef.current;
    if (!el || !pathD || !visible) return;
    try {
      const len = el.getTotalLength();
      if (!len) return;
      const t = clamp(progress, 0, 1);
      const p = el.getPointAtLength(t * len);
      const look = el.getPointAtLength(clamp(t + 0.02, 0, 1) * len);

      if (faceLocked.current == null) {
        faceLocked.current = look.x >= p.x;
      }

      const dx = look.x - p.x;
      const dy = look.y - p.y;
      // CSS degrees: 0 = right; rocket art points up, so offset +90
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;

      setPos({
        x: p.x,
        y: p.y,
        faceRight: faceLocked.current,
        angle,
      });
    } catch {
      /* ignore */
    }
  }, [pathD, progress, visible]);

  if (!visible || !pathD) return null;

  const sprite = theme.traveler?.sprite;
  const kind = theme.traveler?.kind;
  const emoji = TRAVELER_EMOJI[kind] ?? '✨';

  // Fade out before the next node; gone by ~0.9 (App unlocks Journey at GONE_AT)
  let opacity = 1;
  if (segmentProgress > 0.72) {
    opacity = clamp(1 - (segmentProgress - 0.72) / 0.18, 0, 1);
  }
  if (segmentProgress >= 0.9) opacity = 0;

  const spriteClass =
    kind === 'rocket' ? 'traveler-rocket' : 'traveler-king';

  return (
    <div className="traveler-layer" aria-hidden="true">
      <svg className="traveler-probe" aria-hidden>
        <path ref={pathRef} d={pathD} fill="none" />
      </svg>

      <div
        className={`traveler ${sprite ? 'has-sprite' : ''} ${kind === 'rocket' ? 'is-rocket' : ''}`}
        style={{
          left: pos.x,
          top: pos.y,
          opacity,
        }}
      >
        {sprite ? (
          <img
            src={sprite}
            alt=""
            className={spriteClass}
            draggable={false}
            style={
              orientPath
                ? { transform: `rotate(${pos.angle}deg)` }
                : { transform: `scaleX(${pos.faceRight ? -1 : 1})` }
            }
          />
        ) : (
          <span className="traveler-sprite">{emoji}</span>
        )}
      </div>
    </div>
  );
}
