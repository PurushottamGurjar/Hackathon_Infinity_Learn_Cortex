import logoWhiteUrl from '../assets/sidebar/IL_Logo_white.svg';

export default function ILBrandPanel() {
  return (
    <aside className="il-login-brand">
      <div className="il-login-pattern" aria-hidden="true">
        <svg className="il-login-motif m1" viewBox="0 0 48 48" fill="none">
          <path d="M10 30c6-14 22-14 28 0" stroke="currentColor" strokeWidth="2" />
          <path d="M22 14v6M26 14v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <text x="8" y="40" fill="currentColor" fontSize="12" fontFamily="Poppins,sans-serif">
            √x
          </text>
        </svg>
        <svg className="il-login-motif m2" viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="8" stroke="currentColor" strokeWidth="2" />
          <circle cx="24" cy="24" r="2" fill="currentColor" />
          <path d="M24 8v4M24 36v4M8 24h4M36 24h4" stroke="currentColor" strokeWidth="2" />
        </svg>
        <svg className="il-login-motif m3" viewBox="0 0 64 36" fill="none">
          <rect x="4" y="6" width="56" height="24" rx="12" stroke="currentColor" strokeWidth="2" />
          <text
            x="32"
            y="23"
            textAnchor="middle"
            fill="currentColor"
            fontSize="12"
            fontWeight="700"
            fontFamily="Poppins,sans-serif"
          >
            ENG
          </text>
        </svg>
        <svg className="il-login-motif m4" viewBox="0 0 48 48" fill="none">
          <circle cx="18" cy="24" r="6" stroke="currentColor" strokeWidth="2" />
          <circle cx="30" cy="18" r="5" stroke="currentColor" strokeWidth="2" />
          <circle cx="30" cy="30" r="5" stroke="currentColor" strokeWidth="2" />
          <path d="M23 21l4-2M23 27l4 2M30 23v2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <svg className="il-login-motif m5" viewBox="0 0 48 48" fill="none">
          <circle cx="20" cy="20" r="10" stroke="currentColor" strokeWidth="2" />
          <path d="M28 28l10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <svg className="il-login-motif m6" viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="14" stroke="currentColor" strokeWidth="2" />
          <ellipse cx="24" cy="24" rx="6" ry="14" stroke="currentColor" strokeWidth="2" />
          <path d="M10 24h28" stroke="currentColor" strokeWidth="2" />
        </svg>
        <svg className="il-login-motif m7" viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="10" stroke="currentColor" strokeWidth="2" />
          <path d="M24 14v10l6 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <svg className="il-login-motif m8" viewBox="0 0 48 48" fill="none">
          <path
            d="M14 18h20M14 24h20M14 30h12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path d="M30 28l6 6M36 28l-6 6" stroke="currentColor" strokeWidth="2" />
        </svg>
      </div>
      <div className="il-login-brand-inner">
        <img
          className="il-login-wordmark"
          src={logoWhiteUrl}
          alt="Infinity Learn"
          width={220}
          height={78}
        />
        <p className="il-login-byline">BY SRI CHAITANYA</p>
        <p className="il-login-tagline">Power up your learning journey</p>
      </div>
    </aside>
  );
}
