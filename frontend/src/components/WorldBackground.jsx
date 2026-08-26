import { useMemo } from 'react';
import { useTheme } from '../themes/ThemeContext';

function rand(seed) {
  const x = Math.sin(seed * 9999) * 10000;
  return x - Math.floor(x);
}

export default function WorldBackground() {
  const { theme } = useTheme();
  const particles = theme.particles;

  const stars = useMemo(
    () =>
      Array.from({ length: 48 }, (_, i) => ({ //_ means no value , bcz we use length
        id: i,
        left: `${rand(i + 1) * 100}%`,
        top: `${rand(i + 2) * 100}%`,
        size: 1 + rand(i + 3) * 2.5,
        delay: rand(i + 4) * 4,
        dur: 2 + rand(i + 5) * 3,
      })),
    [],
  );

  const clouds = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        id: i,
        top: `${8 + i * 16}%`,
        scale: 0.6 + rand(i + 10) * 0.8,
        dur: 40 + i * 12,
        delay: -i * 8,
        opacity: 0.15 + rand(i + 11) * 0.2,
      })),
    [],
  );

  const leaves = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        left: `${rand(i + 20) * 100}%`,
        delay: rand(i + 21) * 8,
        dur: 8 + rand(i + 22) * 10,
        rot: rand(i + 23) * 360,
      })),
    [],
  );

  const fireflies = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        left: `${10 + rand(i + 30) * 80}%`,
        top: `${20 + rand(i + 31) * 60}%`,
        delay: rand(i + 32) * 5,
        dur: 3 + rand(i + 33) * 4,
      })),
    [],
  );

  const rain = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        id: i,
        left: `${rand(i + 40) * 100}%`,
        delay: rand(i + 41) * 2,
        dur: 0.6 + rand(i + 42) * 0.8,
      })),
    [],
  );

  return (
    <div className={`world-bg theme-${theme.id}`} aria-hidden="true">
      {theme.backgroundImage ? (
        <div
          className="world-image"
          style={{ backgroundImage: `url(${theme.backgroundImage})` }}
        />
      ) : (
        <div className="world-sky" />
      )}
      <div className={`world-horizon ${theme.backgroundImage ? 'on-image' : ''}`} />

      {particles.includes('nebula') && (
        <>
          <div className="nebula nebula-a" />
          <div className="nebula nebula-b" />
        </>
      )}

      {particles.includes('stars') && (
        <div className="stars-field">
          {stars.map((s) => (
            <span
              key={s.id}
              className="twinkle"
              style={{
                left: s.left,
                top: s.top,
                width: s.size,
                height: s.size,
                animationDelay: `${s.delay}s`,
                animationDuration: `${s.dur}s`,
              }}
            />
          ))}
        </div>
      )}

      {particles.includes('meteors') && (
        <>
          <span className="meteor m1" />
          <span className="meteor m2" />
          <span className="meteor m3" />
        </>
      )}

      {particles.includes('clouds') &&
        clouds.map((c) => (
          <div
            key={c.id}
            className="cloud"
            style={{
              top: c.top,
              scale: String(c.scale),
              opacity: c.opacity,
              animationDuration: `${c.dur}s`,
              animationDelay: `${c.delay}s`,
            }}
          />
        ))}

      {particles.includes('fog') && <div className="fog-layer" />}

      {particles.includes('birds') && (
        <div className="birds">
          <span className="bird b1" />
          <span className="bird b2" />
          <span className="bird b3" />
        </div>
      )}

      {particles.includes('embers') && (
        <div className="embers">
          {Array.from({ length: 12 }, (_, i) => (
            <span
              key={i}
              className="ember"
              style={{
                left: `${10 + (i * 7) % 80}%`,
                animationDelay: `${i * 0.4}s`,
                animationDuration: `${4 + (i % 5)}s`,
              }}
            />
          ))}
        </div>
      )}

      {particles.includes('leaves') && (
        <div className="leaves">
          {leaves.map((l) => (
            <span
              key={l.id}
              className="leaf"
              style={{
                left: l.left,
                animationDelay: `${l.delay}s`,
                animationDuration: `${l.dur}s`,
                '--rot': `${l.rot}deg`,
              }}
            />
          ))}
        </div>
      )}

      {particles.includes('butterflies') && (
        <div className="butterflies">
          <span className="butterfly bf1" />
          <span className="butterfly bf2" />
          <span className="butterfly bf3" />
        </div>
      )}

      {particles.includes('sunrays') && <div className="sunrays" />}

      {particles.includes('fireflies') && (
        <div className="fireflies">
          {fireflies.map((f) => (
            <span
              key={f.id}
              className="firefly"
              style={{
                left: f.left,
                top: f.top,
                animationDelay: `${f.delay}s`,
                animationDuration: `${f.dur}s`,
              }}
            />
          ))}
        </div>
      )}

      {particles.includes('mist') && <div className="mist-layer" />}
      {particles.includes('petals') && (
        <div className="petals">
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className="petal"
              style={{
                left: `${i * 10 + 5}%`,
                animationDelay: `${i * 0.7}s`,
                animationDuration: `${9 + (i % 4)}s`,
              }}
            />
          ))}
        </div>
      )}
      {particles.includes('moonrays') && <div className="moon" />}

      {particles.includes('rain') && (
        <div className="rain">
          {rain.map((r) => (
            <span
              key={r.id}
              className="drop"
              style={{
                left: r.left,
                animationDelay: `${r.delay}s`,
                animationDuration: `${r.dur}s`,
              }}
            />
          ))}
        </div>
      )}
      {particles.includes('neon') && (
        <>
          <div className="neon-grid" />
          <div className="neon-glow g1" />
          <div className="neon-glow g2" />
        </>
      )}
      {particles.includes('cars') && (
        <div className="flying-cars">
          <span className="car c1" />
          <span className="car c2" />
        </div>
      )}

      {particles.includes('sand') && <div className="sandstorm" />}
      {particles.includes('heat') && <div className="heat-haze" />}
      {particles.includes('scarabs') && (
        <div className="scarab-swarm">
          <span className="mini-scarab s1" />
          <span className="mini-scarab s2" />
        </div>
      )}

      {particles.includes('sparkles') && (
        <div className="sparkles">
          {Array.from({ length: 8 }, (_, i) => (
            <span
              key={i}
              className="sparkle"
              style={{
                left: `${15 + i * 10}%`,
                top: `${20 + (i % 4) * 18}%`,
                animationDelay: `${i * 0.5}s`,
              }}
            />
          ))}
        </div>
      )}

      {particles.includes('dust') && <div className="cosmic-dust" />}

      {particles.includes('softdots') && (
        <div className="soft-dots">
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={i}
              className="soft-dot"
              style={{
                left: `${8 + (i * 5.2) % 84}%`,
                top: `${12 + (i % 6) * 14}%`,
                animationDelay: `${i * 0.35}s`,
              }}
            />
          ))}
        </div>
      )}

      {particles.includes('waves') && (
        <div className="il-waves">
          <span className="il-wave w1" />
          <span className="il-wave w2" />
        </div>
      )}
    </div>
  );
}
