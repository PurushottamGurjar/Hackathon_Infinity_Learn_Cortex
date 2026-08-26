import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { liveClasses } from '../data/dashboard';
import {
  formatCountdownFromMs,
  isClassOngoing,
  remainingMsUntilStart,
} from '../api/liveClasses';
import {
  mapLiveClassesToSlides,
  mapLiveClassToSlide,
  resolveClassSpecificWeakTopics,
  startLiveClassPrerequisites,
} from '../api/liveClassPrereqs';
import LiveClassDetailModal from './LiveClassDetailModal';

function SlideBody({
  cls,
  now,
  onOpenDetails,
  onStartPrereqs,
  onReadyAction,
  starting,
  needsPrereqs = false,
}) {
  const left = remainingMsUntilStart(cls, now);
  const ongoing = isClassOngoing(cls, now);
  const countdown = formatCountdownFromMs(left);
  const seats = cls.seats != null && cls.seats !== '' ? cls.seats : null;
  const rating = cls.rating != null && cls.rating !== '' ? cls.rating : null;
  const canStart = Boolean(cls?.topic || cls?.subject);
  const readyLabel = ongoing
    ? cls?.zoomLink
      ? 'Join live class'
      : 'View class'
    : "You're ready — View class";

  return (
    <div
      className="dash-live-slide-inner"
      role="button"
      tabIndex={0}
      onClick={() => onOpenDetails?.(cls)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetails?.(cls);
        }
      }}
    >
      <div className="dash-live-top">
        <span className="dash-live-pill">{ongoing ? 'LIVE NOW' : 'LIVE TODAY'}</span>
        {seats ? <span className="dash-live-seats">{seats} joining</span> : null}
      </div>

      <h3>{cls.topic}</h3>
      <p className="dash-live-teacher">
        {cls.teacher}
        {rating != null ? ` · ★ ${rating}` : null}
      </p>

      <div className="dash-live-clock">
        <span>{ongoing ? 'Started' : left <= 0 ? 'Starting' : 'Starts in'}</span>
        <strong>{ongoing ? '00:00:00' : countdown}</strong>
      </div>

      <div className="dash-live-prereq-block">
        {needsPrereqs ? (
          <button
            type="button"
            className="dash-live-cta"
            disabled={!canStart || starting}
            onClick={(e) => {
              e.stopPropagation();
              onStartPrereqs?.(cls);
            }}
          >
            {starting ? 'Loading…' : 'Complete the Prerequisites'}
          </button>
        ) : (
          <button
            type="button"
            className="dash-live-cta is-ready"
            onClick={(e) => {
              e.stopPropagation();
              onReadyAction?.(cls);
            }}
          >
            {readyLabel}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Map API live-class records → carousel slide shape.
 */
export function mapApiLiveClassesToSlides(classes) {
  return mapLiveClassesToSlides(classes);
}

export default function LiveClassCarousel({
  classes,
  masteryDocs = [],
  loading = false,
  emptyLabel = 'No upcoming live classes',
}) {
  const navigate = useNavigate();
  const slides = useMemo(() => {
    if (Array.isArray(classes) && classes.length) return classes;
    if (loading) return [];
    if (classes === undefined) return liveClasses;
    return [];
  }, [classes, loading]);

  const [index, setIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(null);
  const [animKey, setAnimKey] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [selectedClass, setSelectedClass] = useState(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const indexRef = useRef(0);
  const animTimer = useRef(null);
  const total = slides.length;
  const current = slides[index] ?? slides[0];
  const previous = prevIndex != null ? slides[prevIndex] : null;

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

  function openClassModal(cls) {
    setStartError('');
    setSelectedClass(mapLiveClassToSlide(cls));
  }

  function handleReadyAction(cls) {
    const slide = mapLiveClassToSlide(cls);
    if (isClassOngoing(slide) && slide?.zoomLink) {
      window.open(slide.zoomLink, '_blank', 'noopener,noreferrer');
      return;
    }
    openClassModal(slide);
  }

  async function handleCompletePrerequisites(cls) {
    setStarting(true);
    setStartError('');

    try {
      await startLiveClassPrerequisites({
        cls,
        masteryDocs,
        navigate,
      });
      setSelectedClass(null);
    } catch (err) {
      setStartError(err?.message || 'Failed to load prerequisites');
    } finally {
      setStarting(false);
    }
  }

  const previousNeedsPrereqs = previous
    ? resolveClassSpecificWeakTopics(previous, masteryDocs).length > 0
    : false;
  const currentNeedsPrereqs = current
    ? resolveClassSpecificWeakTopics(current, masteryDocs).length > 0
    : false;
  const modalWeakTopics = selectedClass
    ? resolveClassSpecificWeakTopics(selectedClass, masteryDocs)
    : [];
  const modalNeedsPrereqs = modalWeakTopics.length > 0;

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    setIndex(0);
    indexRef.current = 0;
    setPrevIndex(null);
    setSelectedClass(null);
    setStartError('');
  }, [slides]);

  useEffect(() => {
    if (total <= 1 || selectedClass) return undefined;
    const t = setInterval(() => {
      goTo((indexRef.current + 1) % total);
    }, 5000);
    return () => {
      clearInterval(t);
      if (animTimer.current) clearTimeout(animTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- autoplay depends on total / modal
  }, [total, selectedClass]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  if (loading && !current) {
    return (
      <article className="dash-live dash-live-carousel" aria-busy="true">
        <p className="dash-live-empty">Loading live classes…</p>
      </article>
    );
  }

  if (!current) {
    return (
      <article className="dash-live dash-live-carousel">
        <p className="dash-live-empty">{emptyLabel}</p>
      </article>
    );
  }

  return (
    <>
      <article className="dash-live dash-live-carousel" aria-roledescription="carousel">
        <div className="dash-live-viewport">
          {previous ? (
            <div
              key={`out-${animKey}-${previous.id}`}
              className="dash-live-slide is-exit"
              aria-hidden="true"
            >
              <SlideBody
                cls={previous}
                now={now}
                onOpenDetails={openClassModal}
                onStartPrereqs={handleCompletePrerequisites}
                onReadyAction={handleReadyAction}
                starting={starting && selectedClass?.id === previous.id}
                needsPrereqs={previousNeedsPrereqs}
              />
            </div>
          ) : null}
          <div
            key={`in-${animKey}-${current.id}`}
            className={`dash-live-slide${previous ? ' is-enter' : ''}`}
          >
            <SlideBody
              cls={current}
              now={now}
              onOpenDetails={openClassModal}
              onStartPrereqs={handleCompletePrerequisites}
              onReadyAction={handleReadyAction}
              starting={starting && (!selectedClass || selectedClass?.id === current.id)}
              needsPrereqs={currentNeedsPrereqs}
            />
          </div>
        </div>

        {total > 1 ? (
          <div className="dash-live-dots" role="tablist">
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                className={`dash-live-dot${i === index ? ' is-active' : ''}`}
                aria-label={`Show live class ${i + 1}`}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
        ) : null}
      </article>

      {selectedClass ? (
        <LiveClassDetailModal
          liveClass={selectedClass}
          starting={starting}
          error={startError}
          weakTopics={modalWeakTopics}
          needsPrereqs={modalNeedsPrereqs}
          onClose={() => {
            if (starting) return;
            setSelectedClass(null);
            setStartError('');
          }}
          onCompletePrerequisites={handleCompletePrerequisites}
          onReadyAction={handleReadyAction}
        />
      ) : null}
    </>
  );
}
