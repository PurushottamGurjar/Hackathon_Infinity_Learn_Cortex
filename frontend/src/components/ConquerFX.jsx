import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../themes/ThemeContext';

/**
 * Full-screen cinematic conquer / victory overlay.
 * Phases: battle → explode → banner → fireworks → done
 */
export default function ConquerFX({ mission, realmName, onComplete }) {
  const { theme } = useTheme();
  const [phase, setPhase] = useState('battle');
  const doneRef = useRef(onComplete);
  doneRef.current = onComplete;

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase('explode'), 700),
      setTimeout(() => setPhase('banner'), 1400),
      setTimeout(() => setPhase('fireworks'), 2000),
      // When this fires, conquer ends and the king ride starts (busy stays on until ride ends)
      setTimeout(() => doneRef.current?.(), 2800),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const verb = theme.completeVerb;
  const isInfinity = theme.id === 'infinity';

  return (
    <div className={`conquer-fx phase-${phase} theme-${theme.id}`} role="dialog" aria-live="polite">
      <div className="conquer-vignette" />

      {phase === 'battle' && (
        <div className="conquer-battle">
          {isInfinity ? (
            <>
              <span className="clash c1">📚</span>
              <span className="clash c2">✨</span>
              <span className="clash c3">🎓</span>
              <p className="conquer-status">Wrapping up chapter…</p>
            </>
          ) : (
            <>
              <span className="clash c1">⚔</span>
              <span className="clash c2">💥</span>
              <span className="clash c3">⚔</span>
              <p className="conquer-status">Battle raging…</p>
            </>
          )}
        </div>
      )}

      {(phase === 'explode' || phase === 'banner' || phase === 'fireworks') && (
        <div className="conquer-boom">
          {Array.from({ length: 16 }, (_, i) => (
            <span
              key={i}
              className="shard"
              style={{
                '--a': `${(i / 16) * 360}deg`,
                '--d': `${40 + (i % 5) * 18}px`,
                animationDelay: `${(i % 4) * 0.05}s`,
              }}
            />
          ))}
          <div className="smoke-puffs">
            <span className="puff p1" />
            <span className="puff p2" />
            <span className="puff p3" />
          </div>
        </div>
      )}

      {(phase === 'banner' || phase === 'fireworks') && (
        <div className="conquer-banner">
          <p className="banner-verb">{verb}</p>
          <h2 className="banner-title">{realmName || mission?.title}</h2>
          <p className="banner-sub">{mission?.title}</p>
          <div className="rising-flag">{theme.emoji}</div>
        </div>
      )}

      {phase === 'fireworks' && (
        <div className="fireworks">
          {Array.from({ length: 8 }, (_, i) => (
            <span
              key={i}
              className="fw"
              style={{
                left: `${15 + i * 10}%`,
                animationDelay: `${i * 0.12}s`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
