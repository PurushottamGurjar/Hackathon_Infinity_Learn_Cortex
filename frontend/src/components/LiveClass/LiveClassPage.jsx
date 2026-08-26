import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../AppShell';
import LearnAvatarMenu from '../LearnAvatarMenu';
import LiveClassCard from './LiveClassCard';
import LiveClassDetailModal from '../LiveClassDetailModal';
import {
  fetchLiveClasses,
  getClassWindow,
  partitionLiveClasses,
} from '../../api/liveClasses';
import { fetchConceptMastery } from '../../api/learning';
import {
  mapLiveClassToSlide,
  resolveClassSpecificWeakTopics,
  startLiveClassPrerequisites,
} from '../../api/liveClassPrereqs';
import { useAuth } from '../../auth/AuthContext';

function ClassSection({
  title,
  items,
  variant,
  emptyLabel,
  onOpenDetails,
  onCompletePrerequisites,
  startingId,
  masteryDocs,
}) {
  return (
    <section className="lc-section" aria-label={title}>
      <div className="lc-section-head">
        <h2 className="lc-section-title">{title}</h2>
        <span className="lc-section-count">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="lc-empty">{emptyLabel}</p>
      ) : (
        <div className={`lc-grid tone-${variant}`}>
          {items.map((cls) => (
            <LiveClassCard
              key={cls.classId}
              cls={cls}
              variant={variant}
              onOpenDetails={onOpenDetails}
              onCompletePrerequisites={onCompletePrerequisites}
              starting={startingId === cls.classId}
              weakTopics={resolveClassSpecificWeakTopics(cls, masteryDocs)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function onlyPast(classes, now = new Date()) {
  const t = now.getTime();
  return (classes || [])
    .filter((cls) => {
      const { end } = getClassWindow(cls);
      return end && end.getTime() <= t;
    })
    .sort(
      (a, b) =>
        new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime(),
    );
}

/**
 * Live Classes page — same prereq / modal flow as Home live widget.
 */
export default function LiveClassPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [upcomingRaw, setUpcomingRaw] = useState([]);
  const [pastRaw, setPastRaw] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [error, setError] = useState('');
  const [masteryDocs, setMasteryDocs] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [startingId, setStartingId] = useState(null);
  const [startError, setStartError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoadState('loading');
    setError('');

    Promise.all([
      fetchLiveClasses({ upcomingOnly: true, limit: 50 }),
      fetchLiveClasses({ upcomingOnly: false, limit: 50 }),
    ])
      .then(([upcomingRes, allRes]) => {
        if (cancelled) return;
        setUpcomingRaw(upcomingRes);
        setPastRaw(onlyPast(allRes));
        setLoadState('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setUpcomingRaw([]);
        setPastRaw([]);
        setError(err?.message || 'Failed to load live classes');
        setLoadState('error');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const studentId = user?.studentId || 'STU001';
    let cancelled = false;

    (async () => {
      try {
        const docs = await fetchConceptMastery(studentId);
        if (cancelled) return;
        setMasteryDocs(docs);
      } catch (err) {
        if (cancelled) return;
        console.warn('concept-mastery fetch failed:', err?.message || err);
        setMasteryDocs([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.studentId]);

  const { ongoing, upcoming } = useMemo(
    () => partitionLiveClasses(upcomingRaw),
    [upcomingRaw],
  );

  function openClassModal(cls) {
    setStartError('');
    setSelectedClass(mapLiveClassToSlide(cls));
  }

  function handleReadyAction(cls) {
    const slide = mapLiveClassToSlide(cls);
    if (slide?.zoomLink && String(slide.status || '').toLowerCase() === 'live') {
      window.open(slide.zoomLink, '_blank', 'noopener,noreferrer');
      return;
    }
    openClassModal(slide);
  }

  async function handleCompletePrerequisites(cls) {
    const slide = mapLiveClassToSlide(cls);
    const weak = resolveClassSpecificWeakTopics(slide, masteryDocs);
    if (!weak.length) {
      handleReadyAction(slide);
      return;
    }

    const id = slide?.id || slide?.classId || 'current';
    setStartingId(id);
    setStartError('');

    try {
      await startLiveClassPrerequisites({
        cls: slide,
        masteryDocs,
        navigate,
      });
      setSelectedClass(null);
    } catch (err) {
      setStartError(err?.message || 'Failed to load prerequisites');
      setSelectedClass(slide);
    } finally {
      setStartingId(null);
    }
  }

  return (
    <AppShell>
      <div className="lc-page">
        <header className="learn-top">
          <h1 className="learn-heading">Live Classes</h1>
          <LearnAvatarMenu />
        </header>

        {loadState === 'loading' ? (
          <p className="lc-status">Loading live classes…</p>
        ) : null}

        {loadState === 'error' ? (
          <p className="lc-status is-error">{error}</p>
        ) : null}

        {loadState === 'ready' ? (
          <div className="lc-sections">
            <ClassSection
              title="Ongoing class"
              items={ongoing}
              variant="ongoing"
              emptyLabel="No class is live right now."
              onOpenDetails={openClassModal}
              onCompletePrerequisites={handleCompletePrerequisites}
              startingId={startingId}
              masteryDocs={masteryDocs}
            />
            <ClassSection
              title="Upcoming classes"
              items={upcoming}
              variant="upcoming"
              emptyLabel="No upcoming classes scheduled."
              onOpenDetails={openClassModal}
              onCompletePrerequisites={handleCompletePrerequisites}
              startingId={startingId}
              masteryDocs={masteryDocs}
            />
            <ClassSection
              title="Past classes"
              items={pastRaw}
              variant="past"
              emptyLabel="No past classes yet."
              onOpenDetails={openClassModal}
              onCompletePrerequisites={handleCompletePrerequisites}
              startingId={startingId}
              masteryDocs={masteryDocs}
            />
          </div>
        ) : null}
      </div>

      {selectedClass ? (
        <LiveClassDetailModal
          liveClass={selectedClass}
          starting={Boolean(startingId)}
          error={startError}
          weakTopics={resolveClassSpecificWeakTopics(selectedClass, masteryDocs)}
          needsPrereqs={
            resolveClassSpecificWeakTopics(selectedClass, masteryDocs).length > 0
          }
          onClose={() => {
            if (startingId) return;
            setSelectedClass(null);
            setStartError('');
          }}
          onCompletePrerequisites={handleCompletePrerequisites}
          onReadyAction={handleReadyAction}
        />
      ) : null}
    </AppShell>
  );
}
