import { useTheme } from '../themes/ThemeContext';

function Stars({ count }) {
  return (
    <div className="stars">
      {[0, 1, 2].map((i) => (
        <span key={i} className={`star ${i < count ? 'filled' : ''}`} />
      ))}
    </div>
  );
}

function FortArt({ status, index, images }) {
  const src = images?.[index % (images?.length || 1)];

  if (src) {
    return (
      <div className={`fort-sprite status-${status}`}>
        <img src={src} alt="" className="fort-img" draggable={false} />
        {status === 'locked' && <span className="fort-badge lock">🔒</span>}
        {status === 'done' && <span className="fort-badge win">✓</span>}
        {status === 'active' && <span className="fort-torch" />}
        {status === 'done' && <span className="fort-smoke" />}
      </div>
    );
  }

  return (
    <svg className="node-art" viewBox="0 0 80 80" aria-hidden="true">
      <defs>
        <linearGradient id="fortStone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8a7355" />
          <stop offset="100%" stopColor="#4a3728" />
        </linearGradient>
      </defs>
      <rect x="12" y="32" width="56" height="36" fill="url(#fortStone)" rx="2" />
      <rect x="8" y="22" width="16" height="46" fill="#5c4634" />
      <rect x="56" y="22" width="16" height="46" fill="#5c4634" />
      <rect x="32" y="18" width="16" height="50" fill="#6b5340" />
      {status === 'locked' && (
        <text x="40" y="58" textAnchor="middle" fontSize="14">
          🔒
        </text>
      )}
      {status === 'done' && (
        <text x="40" y="62" textAnchor="middle" fontSize="12" fill="#ffd56a">
          ✓
        </text>
      )}
    </svg>
  );
}

function PlanetArt({ status, index, images }) {
  const src = images?.[index % (images?.length || 1)];

  if (src) {
    return (
      <div className={`planet-sprite status-${status}`}>
        <img src={src} alt="" className="planet-img" draggable={false} />
        {status === 'locked' && <span className="fort-badge lock">🔒</span>}
        {status === 'done' && <span className="fort-badge win">✓</span>}
      </div>
    );
  }

  const hues = [20, 15, 40, 260];
  const h = hues[index % hues.length];
  return (
    <svg className="node-art" viewBox="0 0 80 80" aria-hidden="true">
      <defs>
        <radialGradient id={`planet${index}`} cx="35%" cy="30%">
          <stop offset="0%" stopColor={`hsl(${h}, 70%, 65%)`} />
          <stop offset="100%" stopColor={`hsl(${h}, 60%, 28%)`} />
        </radialGradient>
      </defs>
      {index === 2 && (
        <ellipse
          className="planet-ring"
          cx="40"
          cy="42"
          rx="36"
          ry="10"
          fill="none"
          stroke="rgba(200,180,120,0.55)"
          strokeWidth="3"
        />
      )}
      <circle
        cx="40"
        cy="40"
        r="22"
        fill={status === 'locked' ? '#2e2a4a' : `url(#planet${index})`}
        className={status === 'active' ? 'planet-spin' : ''}
        opacity={status === 'locked' ? 0.55 : 1}
      />
      {status === 'active' && (
        <circle
          cx="40"
          cy="40"
          r="26"
          fill="none"
          stroke="var(--glow)"
          strokeWidth="2"
          className="orbit-pulse"
          strokeDasharray="4 6"
        />
      )}
      {status === 'done' && (
        <circle cx="40" cy="40" r="24" fill="none" stroke="#22d3ee" strokeWidth="2" />
      )}
      {status === 'locked' && (
        <text x="40" y="46" textAnchor="middle" fontSize="14">
          🔒
        </text>
      )}
      {status === 'done' && (
        <text x="40" y="46" textAnchor="middle" fontSize="14" fill="#22d3ee">
          ✓
        </text>
      )}
    </svg>
  );
}

function TerritoryArt({ status, index }) {
  const animals = ['🦁', '🐘', '🐵', '🦅'];
  return (
    <div className={`territory-art status-${status}`}>
      <div className="territory-ring" />
      <span className="territory-creature">{animals[index % animals.length]}</span>
      {status === 'locked' && <span className="territory-lock">🔒</span>}
      {status === 'done' && <span className="territory-check">✓</span>}
    </div>
  );
}

const CHAPTER_TONES = ['chem', 'phys', 'botany', 'zoo'];

function ChapterArt({ status, index, images }) {
  const src = images?.[index % (images?.length || 1)];
  const num = String(index + 1).padStart(2, '0');
  const tone = CHAPTER_TONES[index % CHAPTER_TONES.length];

  if (src) {
    return (
      <div className={`chapter-sprite status-${status}`}>
        <img src={src} alt="" className="chapter-topic-img" draggable={false} />
        {status === 'locked' && <span className="chapter-lock" aria-hidden="true">🔒</span>}
        {status === 'done' && <span className="chapter-check" aria-hidden="true">✓</span>}
        {status === 'active' && <span className="chapter-pulse" aria-hidden="true" />}
      </div>
    );
  }

  return (
    <div className={`chapter-art tone-${tone} status-${status}`}>
      <span className="chapter-num">{num}</span>
      {status === 'locked' && <span className="chapter-lock" aria-hidden="true">🔒</span>}
      {status === 'done' && <span className="chapter-check" aria-hidden="true">✓</span>}
      {status === 'active' && <span className="chapter-pulse" aria-hidden="true" />}
    </div>
  );
}

function TempleArt({ status }) {
  return (
    <svg className="node-art" viewBox="0 0 80 80" aria-hidden="true">
      <path
        d="M40 12 L68 40 L60 40 L60 68 L20 68 L20 40 L12 40 Z"
        fill={status === 'locked' ? '#2a3048' : '#3a4568'}
      />
      <rect x="34" y="48" width="12" height="20" fill="#0a0c14" />
      {status === 'active' && (
        <>
          <circle cx="28" cy="36" r="3" fill="#e94560" className="lantern" />
          <circle cx="52" cy="36" r="3" fill="#e94560" className="lantern" />
        </>
      )}
      {status === 'done' && (
        <text x="40" y="44" textAnchor="middle" fontSize="14" fill="#4ecdc4">
          ✓
        </text>
      )}
      {status === 'locked' && (
        <text x="40" y="44" textAnchor="middle" fontSize="12">
          🔒
        </text>
      )}
    </svg>
  );
}

function TowerArt({ status }) {
  return (
    <svg className="node-art" viewBox="0 0 80 80" aria-hidden="true">
      <rect
        x="28"
        y="16"
        width="24"
        height="52"
        fill={status === 'locked' ? '#3a2060' : '#1a0533'}
        stroke={status === 'active' ? '#00f5d4' : status === 'done' ? '#f72585' : '#5a3a80'}
        strokeWidth="2"
      />
      <rect x="32" y="22" width="6" height="6" fill={status === 'active' ? '#00f5d4' : '#7b2cbf'} className={status === 'active' ? 'neon-blink' : ''} />
      <rect x="42" y="22" width="6" height="6" fill="#f72585" className={status === 'active' ? 'neon-blink' : ''} style={{ animationDelay: '0.3s' }} />
      <rect x="32" y="34" width="16" height="4" fill="#00f5d4" opacity="0.6" />
      <rect x="32" y="44" width="16" height="4" fill="#f72585" opacity="0.5" />
      {status === 'locked' && (
        <text x="40" y="58" textAnchor="middle" fontSize="12">
          🔒
        </text>
      )}
      {status === 'done' && (
        <text x="40" y="58" textAnchor="middle" fontSize="14" fill="#00f5d4">
          ✓
        </text>
      )}
    </svg>
  );
}

function PyramidArt({ status }) {
  return (
    <svg className="node-art" viewBox="0 0 80 80" aria-hidden="true">
      <path
        d="M40 14 L70 66 L10 66 Z"
        fill={status === 'locked' ? '#5c4a32' : '#c9a227'}
        opacity={status === 'locked' ? 0.55 : 1}
      />
      <path d="M40 14 L40 66 L10 66 Z" fill="rgba(0,0,0,0.2)" />
      {status === 'active' && (
        <path className="golden-beam" d="M40 14 L46 28 L34 28 Z" fill="#f0e68c" />
      )}
      {status === 'done' && (
        <circle cx="40" cy="42" r="8" fill="#d4af37" className="treasure-glow" />
      )}
      {status === 'locked' && (
        <text x="40" y="52" textAnchor="middle" fontSize="12">
          🔒
        </text>
      )}
    </svg>
  );
}

function NodeVisual({ art, status, index, images }) {
  switch (art) {
    case 'fort':
      return <FortArt status={status} index={index} images={images} />;
    case 'planet':
      return <PlanetArt status={status} index={index} images={images} />;
    case 'territory':
      return <TerritoryArt status={status} index={index} />;
    case 'chapter':
      return <ChapterArt status={status} index={index} images={images} />;
    case 'temple':
      return <TempleArt status={status} />;
    case 'tower':
      return <TowerArt status={status} />;
    case 'pyramid':
      return <PyramidArt status={status} />;
    default:
      return <FortArt status={status} index={index} images={images} />;
  }
}

export default function MissionNode({
  mission,
  top,
  left,
  selected,
  onSelect,
  index,
  realmName,
  conquering,
  nodeImages,
}) {
  const { theme } = useTheme();
  const status = mission.status;
  const images = nodeImages ?? theme.nodeImages;

  return (
    <button
      type="button"
      className={`node ${status} ${selected ? 'is-selected' : ''} ${conquering ? 'is-conquering' : ''} art-${theme.nodeArt} ${images ? 'has-sprite' : ''}`}
      style={{ top, left }}
      onClick={() => onSelect(mission.id)}
      aria-label={`${mission.title}, ${status}`}
    >
      <Stars count={mission.stars} />
      <div className="gem" data-status={status}>
        <div className="gem-aura" />
        <NodeVisual
          art={theme.nodeArt}
          status={status}
          index={index}
          images={images}
        />
        {status === 'active' && <span className="active-burst" />}
      </div>
      <span className="node-realm">{realmName}</span>
      <span className="node-label">{mission.title}</span>
      <span className="node-sub">{mission.minutes} min</span>
    </button>
  );
}
