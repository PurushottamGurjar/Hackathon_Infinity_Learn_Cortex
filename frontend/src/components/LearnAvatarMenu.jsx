import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';

/**
 * Profile avatar in the Learn header (top-right), with logout menu.
 */
export default function LearnAvatarMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const initials = useMemo(() => {
    const parts = String(user?.name || user?.studentId || 'ST')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) return 'ST';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }, [user?.name, user?.studentId]);

  useEffect(() => {
    if (!open) return undefined;
    function onDocClick(e) {
      if (!ref.current?.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={`learn-avatar-corner${open ? ' is-open' : ''}`} ref={ref}>
      <button
        type="button"
        className="learn-avatar"
        title={user?.name || 'Profile'}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{initials}</span>
        <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
          <path
            d="M1 1.5L6 6.5L11 1.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {open ? (
        <div className="learn-avatar-menu" role="menu">
          <p className="learn-avatar-menu-name">{user?.name || user?.studentId || 'Learner'}</p>
          <button
            type="button"
            className="learn-avatar-menu-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              logout();
            }}
          >
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
