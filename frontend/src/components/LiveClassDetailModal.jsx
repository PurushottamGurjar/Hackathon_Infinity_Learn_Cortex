import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  formatClassWhen,
  formatCountdownFromMs,
  isClassOngoing,
  remainingMsUntilStart,
} from '../api/liveClasses';
import onlineClassArt from '../assets/live/online-class.png';
import LiveClassPrereqHint from './LiveClass/LiveClassPrereqHint';

function subjectTone(subject) {
  const s = String(subject || '').toLowerCase();
  if (s.includes('chem')) return 'chemistry';
  if (s.includes('bio')) return 'biology';
  if (s.includes('math')) return 'maths';
  if (s.includes('phys')) return 'physics';
  return 'default';
}

function LiveClassArt() {
  return (
    <div className="lc-modal-art-wrap">
      <img
        className="lc-modal-hero-art"
        src={onlineClassArt}
        alt=""
        loading="lazy"
      />
    </div>
  );
}

/**
 * Reusable live-class detail modal (LessonSession-style shell).
 * Opens from Home carousel (or elsewhere) with countdown banner + class details.
 */
export default function LiveClassDetailModal({
  liveClass,
  onClose,
  onCompletePrerequisites,
  onReadyAction,
  starting = false,
  error = '',
  weakTopics = [],
  needsPrereqs,
}) {
  const [now, setNow] = useState(() => new Date());
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onCloseRef.current?.();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!liveClass) return null;

  const left = remainingMsUntilStart(liveClass, now);
  const ongoing = isClassOngoing(liveClass, now);
  const countdown = formatCountdownFromMs(left);
  const tone = subjectTone(liveClass.subject);
  const title = liveClass.topic || liveClass.chapterName || 'Live class';
  const when = formatClassWhen(liveClass);
  const duration = Number(liveClass.durationMinutes) || 0;
  const showPrereqs =
    typeof needsPrereqs === 'boolean'
      ? needsPrereqs
      : (weakTopics || []).length > 0;
  const readyLabel = ongoing
    ? liveClass?.zoomLink
      ? 'Join live class'
      : 'Got it'
    : "You're ready";

  function handleBackdrop(e) {
    if (e.target !== e.currentTarget) return;
    onClose?.();
  }

  const modal = (
    <div
      className="lesson-session lc-modal"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={handleBackdrop}
    >
      <div
        className="lesson-session-card lc-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="lesson-session-header">
          <div className="lesson-session-heading">
            <p className="lesson-session-eyebrow">
              {String(liveClass.subject || 'Live class').toUpperCase()}
            </p>
            <h2 className="lesson-session-title">{title}</h2>
            <p className="lesson-session-sub">
              {liveClass.teacher || 'Teacher'}
              {liveClass.chapterName ? ` · ${liveClass.chapterName}` : ''}
            </p>
          </div>
          <button
            type="button"
            className="lesson-session-close"
            aria-label="Close"
            title="Close"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="lesson-session-body lc-modal-body">
          <div className={`lc-modal-banner tone-${tone}`}>
            <div className="lc-modal-banner-copy">
              <span className="lc-modal-live-pill">
                {ongoing ? 'LIVE NOW' : 'LIVE TODAY'}
              </span>
              <p className="lc-modal-banner-label">
                {ongoing
                  ? 'Class is live'
                  : left <= 0
                    ? 'Live class starting'
                    : 'Live class starting in'}
              </p>
              <strong className="lc-modal-banner-clock">
                {ongoing ? '00:00:00' : countdown}
              </strong>
            </div>
            <LiveClassArt />
          </div>

          <div className="lc-modal-meta">
            <div className="lc-modal-meta-item">
              <span className="lc-modal-meta-label">Schedule</span>
              <span className="lc-modal-meta-value">{when}</span>
            </div>
            <div className="lc-modal-meta-item">
              <span className="lc-modal-meta-label">Duration</span>
              <span className="lc-modal-meta-value">
                {duration ? `${duration} mins` : 'TBD'}
              </span>
            </div>
            <div className="lc-modal-meta-item">
              <span className="lc-modal-meta-label">Status</span>
              <span className="lc-modal-meta-value">
                {ongoing ? 'Live' : liveClass.status || 'Scheduled'}
              </span>
            </div>
            {liveClass.chapterName ? (
              <div className="lc-modal-meta-item">
                <span className="lc-modal-meta-label">Chapter</span>
                <span className="lc-modal-meta-value">{liveClass.chapterName}</span>
              </div>
            ) : null}
          </div>

          {showPrereqs ? (
            <LiveClassPrereqHint
              weakTopics={weakTopics}
              chapterName={liveClass.chapterName}
              topicName={liveClass.topic || liveClass.topicName}
            />
          ) : (
            <aside className="lc-prereq-hint is-compact lc-prereq-ready">
              <div className="lc-prereq-hint-row">
                <span className="lc-prereq-hint-icon is-ready" aria-hidden="true">
                  ✓
                </span>
                <div className="lc-prereq-hint-copy">
                  <p className="lc-prereq-hint-title">
                    No weak prerequisites — you&apos;re ready for class
                  </p>
                </div>
              </div>
            </aside>
          )}

          {error ? <p className="lc-modal-error">{error}</p> : null}

          <div className="lc-modal-actions">
            {showPrereqs ? (
              <button
                type="button"
                className="lc-modal-primary"
                disabled={starting}
                onClick={() => onCompletePrerequisites?.(liveClass)}
              >
                {starting ? 'Loading…' : 'Complete the Prerequisites'}
              </button>
            ) : (
              <button
                type="button"
                className="lc-modal-primary is-ready"
                onClick={() => {
                  if (onReadyAction) onReadyAction(liveClass);
                  else onClose?.();
                }}
              >
                {readyLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modal;
  return createPortal(modal, document.body);
}
