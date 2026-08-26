import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../auth/AuthContext';
import {
  FALLBACK_PROGRESS,
  fetchStudentProgress,
} from '../api/progress';
import ProgressChart from './ProgressChart';

const PERIODS = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];

const CHART_ORDER = [
  'accuracyTrend',
  'masteryProgress',
  'questionsAttempted',
  'correctVsIncorrect',
  'classificationBreakdown',
  'masteryByConcept',
  'learningActivity',
  'subjectAccuracy',
];

const ACCENT = {
  accuracyTrend: '#2f6bff',
  masteryProgress: '#22a06b',
  questionsAttempted: '#6366f1',
  correctVsIncorrect: '#f59e0b',
  learningActivity: '#0ea5e9',
  masteryByConcept: '#22a06b',
  classificationBreakdown: '#8b5cf6',
  subjectAccuracy: '#2f6bff',
};

function buildSlides(doc) {
  const charts = doc?.charts || {};
  const keys =
    Array.isArray(doc?.availableCharts) && doc.availableCharts.length
      ? doc.availableCharts
      : CHART_ORDER;
  return keys
    .filter((k) => charts[k])
    .map((key) => ({ key, ...charts[key] }));
}

function formatPct(n) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  return `${Math.round(Number(n) * 10) / 10}%`;
}

function periodLabel(period) {
  if (period === 'day') return 'Last 24 hours';
  if (period === 'month') return 'Last 30 days';
  return 'Last 7 days';
}


function GraphFullscreen({ viewer, onClose, onChangePeriod }) {
  const [i, setI] = useState(viewer.startIndex || 0);
  const slides = viewer.slides || [];
  const slide = slides[i] || slides[0];
  const summary = viewer.summary;
  const accent = ACCENT[slide?.key] || '#2f6bff';

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setI((n) => (n + 1) % Math.max(slides.length, 1));
      if (e.key === 'ArrowLeft') {
        setI((n) => (n - 1 + slides.length) % Math.max(slides.length, 1));
      }
    }
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, slides.length]);

  if (!slide) return null;

  return createPortal(
    <div
      className="graph-fs"
      role="dialog"
      aria-modal="true"
      aria-label={slide.title}
    >
      <div className="graph-fs-backdrop" onClick={onClose} />
      <div className="graph-fs-shell" style={{ '--graph-accent': accent }}>
        <header className="graph-fs-top">
          <div className="graph-fs-brand">
            <span className="graph-fs-orb" aria-hidden="true" />
            <div>
              <p className="graph-fs-kicker">{periodLabel(viewer.period)}</p>
              <h2>{slide.title}</h2>
            </div>
          </div>

          <div className="graph-fs-controls">
            <div className="graph-fs-periods" role="tablist">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={viewer.period === p.id}
                  className={`graph-fs-period${
                    viewer.period === p.id ? ' is-active' : ''
                  }`}
                  onClick={() => onChangePeriod(p.id, i)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="graph-fs-close"
              onClick={onClose}
              aria-label="Close fullscreen"
            >
              ×
            </button>
          </div>
        </header>

        <p className="graph-fs-desc">{slide.description}</p>

        <div className="graph-fs-stage">
          {slides.length > 1 ? (
            <button
              type="button"
              className="graph-fs-nav is-prev"
              aria-label="Previous graph"
              onClick={() =>
                setI((n) => (n - 1 + slides.length) % slides.length)
              }
            >
              ‹
            </button>
          ) : null}

          <div className="graph-fs-canvas-wrap">
            <div
              key={`${slide.key}-${viewer.period}-${viewer.fetchId}`}
              className="graph-fs-canvas"
            >
              <ProgressChart chart={slide} visual="full" />
            </div>
          </div>

          {slides.length > 1 ? (
            <button
              type="button"
              className="graph-fs-nav is-next"
              aria-label="Next graph"
              onClick={() => setI((n) => (n + 1) % slides.length)}
            >
              ›
            </button>
          ) : null}
        </div>

        <footer className="graph-fs-foot">
          <div className="graph-fs-thumbs" role="tablist">
            {slides.map((s, idx) => (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={idx === i}
                className={`graph-fs-thumb${idx === i ? ' is-active' : ''}`}
                style={{ '--thumb-accent': ACCENT[s.key] || '#2f6bff' }}
                onClick={() => setI(idx)}
              >
                {s.title}
              </button>
            ))}
          </div>
          {summary ? (
            <div className="graph-fs-stats">
              <span>
                <em>{formatPct(summary.overallAccuracy)}</em> accuracy
              </span>
              <span>
                <em>
                  {summary.correctAnswers ?? 0}/{summary.totalQuestions ?? 0}
                </em>{' '}
                correct
              </span>
              <span>
                <em>{summary.strongConcepts ?? 0}</em> strong ·{' '}
                <em>{summary.weakConcepts ?? 0}</em> weak
              </span>
            </div>
          ) : null}
        </footer>
      </div>
    </div>,
    document.body,
  );
}

export default function ProgressGraphs() {
  const { user } = useAuth();
  const [period, setPeriod] = useState('week');
  const [doc, setDoc] = useState(FALLBACK_PROGRESS);
  const [loadState, setLoadState] = useState('idle');
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(null);
  const [animKey, setAnimKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [viewer, setViewer] = useState(null);
  const indexRef = useRef(0);
  const animTimer = useRef(null);
  const fetchSeq = useRef(0);

  const slides = useMemo(() => buildSlides(doc), [doc]);
  const total = slides.length;
  const current = slides[index] ?? slides[0];
  const previous = prevIndex != null ? slides[prevIndex] : null;
  const summary = doc?.summary;
  const accent = ACCENT[current?.key] || '#2f6bff';

  useEffect(() => {
    let cancelled = false;
    const studentId = user?.studentId || 'STU001';
    const seq = ++fetchSeq.current;

    (async () => {
      setLoadState('loading');
      setError('');
      try {
        const data = await fetchStudentProgress(studentId, period);
        if (cancelled || seq !== fetchSeq.current) return;
        setDoc(data);
        setLoadState('ready');
        setIndex(0);
        indexRef.current = 0;
        setPrevIndex(null);
      } catch (err) {
        if (cancelled || seq !== fetchSeq.current) return;
        setDoc({ ...FALLBACK_PROGRESS, period });
        setLoadState('ready');
        setError(err?.message || 'Showing sample graphs');
        setIndex(0);
        indexRef.current = 0;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.studentId, period]);

  function goTo(next) {
    const from = indexRef.current;
    if (next === from || total <= 1) return;
    if (animTimer.current) clearTimeout(animTimer.current);
    indexRef.current = next;
    setPrevIndex(from);
    setIndex(next);
    setAnimKey((k) => k + 1);
    animTimer.current = setTimeout(() => setPrevIndex(null), 480);
  }

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  /* Card carousel keeps running even while fullscreen is open */
  useEffect(() => {
    if (total <= 1 || paused) return undefined;
    const t = setInterval(() => {
      goTo((indexRef.current + 1) % total);
    }, 3800);
    return () => {
      clearInterval(t);
      if (animTimer.current) clearTimeout(animTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, paused, period]);

  function openViewer(slideKey) {
    const startIndex = Math.max(
      0,
      slides.findIndex((s) => s.key === slideKey),
    );
    setViewer({
      period,
      summary,
      slides: slides.map((s) => ({ ...s })),
      startIndex,
      fetchId: fetchSeq.current,
    });
  }

  async function changeViewerPeriod(nextPeriod, keepIndex) {
    const studentId = user?.studentId || 'STU001';
    try {
      const data = await fetchStudentProgress(studentId, nextPeriod);
      const nextSlides = buildSlides(data);
      setViewer((v) =>
        v
          ? {
              ...v,
              period: nextPeriod,
              summary: data.summary,
              slides: nextSlides,
              startIndex: Math.min(keepIndex, Math.max(nextSlides.length - 1, 0)),
              fetchId: Date.now(),
            }
          : v,
      );
    } catch {
      const data = { ...FALLBACK_PROGRESS, period: nextPeriod };
      const nextSlides = buildSlides(data);
      setViewer((v) =>
        v
          ? {
              ...v,
              period: nextPeriod,
              summary: data.summary,
              slides: nextSlides,
              startIndex: Math.min(keepIndex, Math.max(nextSlides.length - 1, 0)),
              fetchId: Date.now(),
            }
          : v,
      );
    }
  }

  function SlideCard({ slide, className, interactive }) {
    const a = ACCENT[slide.key] || '#2f6bff';
    return (
      <div
        className={className}
        style={{ '--graph-accent': a }}
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        onClick={interactive ? () => openViewer(slide.key) : undefined}
        onKeyDown={
          interactive
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openViewer(slide.key);
                }
              }
            : undefined
        }
        aria-label={interactive ? `Open ${slide.title} fullscreen` : undefined}
        aria-hidden={!interactive || undefined}
      >
        <div className="dash-graphs-slide-meta">
          <h3>{slide.title}</h3>
        </div>
        <div className="dash-graphs-canvas">
          <ProgressChart chart={slide} visual="compact" />
        </div>
      </div>
    );
  }

  return (
    <>
      <article
        className="dash-graphs"
        style={{ '--graph-accent': accent }}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <header className="dash-graphs-head">
          <div>
            <p className="dash-chip">Graphs</p>
            {error ? <p className="dash-graphs-hint">{error}</p> : null}
          </div>
          <div className="dash-graphs-periods" role="tablist" aria-label="Period">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={period === p.id}
                className={`dash-graphs-period${period === p.id ? ' is-active' : ''}`}
                onClick={() => setPeriod(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </header>

        {summary ? (
          <div className="dash-graphs-stats">
            <div>
              <span>Accuracy</span>
              <strong>{formatPct(summary.overallAccuracy)}</strong>
            </div>
            <div>
              <span>Velocity</span>
              <strong>{summary.learningVelocity || '—'}</strong>
            </div>
            <div>
              <span>Q’s</span>
              <strong>{summary.totalQuestions ?? 0}</strong>
            </div>
          </div>
        ) : null}

        <div className="dash-graphs-viewport">
          {loadState === 'loading' && !current ? (
            <p className="dash-graphs-loading">Loading graphs…</p>
          ) : null}

          {previous ? (
            <SlideCard
              key={`out-${animKey}-${previous.key}`}
              slide={previous}
              className="dash-graphs-slide is-exit"
              interactive={false}
            />
          ) : null}

          {current ? (
            <SlideCard
              key={`in-${animKey}-${current.key}`}
              slide={current}
              className={`dash-graphs-slide${previous ? ' is-enter' : ''}`}
              interactive
            />
          ) : null}
        </div>

        {total > 1 ? (
          <div className="dash-graphs-dots" role="tablist">
            {slides.map((slide, i) => (
              <button
                key={slide.key}
                type="button"
                role="tab"
                aria-selected={i === index}
                className={`dash-graphs-dot${i === index ? ' is-active' : ''}`}
                style={{
                  background:
                    i === index ? ACCENT[slide.key] || '#2f6bff' : undefined,
                }}
                aria-label={slide.title}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
        ) : null}
      </article>

      {viewer ? (
        <GraphFullscreen
          key={viewer.fetchId}
          viewer={viewer}
          onClose={() => setViewer(null)}
          onChangePeriod={changeViewerPeriod}
        />
      ) : null}
    </>
  );
}
