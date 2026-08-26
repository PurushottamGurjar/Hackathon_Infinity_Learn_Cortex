import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import LearnAvatarMenu from '../components/LearnAvatarMenu';
import LiveClassCarousel, {
  mapApiLiveClassesToSlides,
} from '../components/LiveClassCarousel';
import ProgressGraphs from '../components/ProgressGraphs';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../themes/ThemeContext';
import { fetchStudentRoadmap, groupRoadmapBySubject } from '../api/roadmap';
import {
  fetchLiveClasses,
  partitionLiveClasses,
} from '../api/liveClasses';
import { fetchConceptMastery } from '../api/learning';

function stepTone(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'pending' || s === 'active' || s === 'in_progress') {
    return { tone: 'next', label: 'Up next', locked: false };
  }
  if (s === 'completed' || s === 'done') {
    return { tone: 'done', label: 'Completed', locked: false };
  }
  return { tone: 'locked', label: 'Locked', locked: true };
}

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { setTheme } = useTheme();
  const [doc, setDoc] = useState(null);
  const [loadState, setLoadState] = useState('idle');
  const [error, setError] = useState('');
  const [liveSlides, setLiveSlides] = useState([]);
  const [liveLoadState, setLiveLoadState] = useState('loading');
  const [masteryDocs, setMasteryDocs] = useState([]);

  useEffect(() => {
    setTheme('infinity');
  }, [setTheme]);

  useEffect(() => {
    const studentId = user?.studentId;
    if (!studentId) {
      setDoc(null);
      setLoadState('empty');
      setError('No student linked to this account. Sign up again or log in as STU001.');
      return;
    }

    let cancelled = false;
    setLoadState('loading');
    setError('');
    setDoc(null);

    (async () => {
      try {
        const data = await fetchStudentRoadmap(studentId);
        if (cancelled) return;
        setDoc(data);
        setLoadState('ready');
      } catch (err) {
        if (cancelled) return;
        setDoc(null);
        setLoadState('error');
        setError(err?.message || 'Failed to load roadmap');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.studentId]);

  useEffect(() => {
    let cancelled = false;
    setLiveLoadState('loading');

    (async () => {
      try {
        const classes = await fetchLiveClasses({
          upcomingOnly: true,
          limit: 50,
        });
        if (cancelled) return;
        const { ongoing, upcoming } = partitionLiveClasses(classes);
        const ordered = [...ongoing, ...upcoming];
        setLiveSlides(mapApiLiveClassesToSlides(ordered));
        setLiveLoadState('ready');
      } catch (err) {
        if (cancelled) return;
        console.warn('live-classes fetch failed:', err?.message || err);
        setLiveSlides([]);
        setLiveLoadState('error');
      }
    })();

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

  const steps = doc?.roadmap ?? [];
  const subjectGroups = useMemo(() => groupRoadmapBySubject(steps), [steps]);
  const todayMeta = doc?.todayPlan;
  const progress = doc?.currentStatus;

  const focusStepId = useMemo(() => {
    const active = steps.find((s) => stepTone(s.status).tone === 'next');
    return active?.step ?? steps[0]?.step ?? 1;
  }, [steps]);

  function openJourney(stepId = focusStepId, subject, step) {
    if (subject) {
      const params = new URLSearchParams({ subject });
      if (step?.topic) params.set('topic', step.topic);
      if (step?.topicId) params.set('topicId', step.topicId);
      navigate(`/learn/personalized-learning?${params.toString()}`);
      return;
    }
    navigate('/journey', { state: { focusId: stepId } });
  }

  return (
    <AppShell hideTopBar>
      <div className="dash">
        <header className="learn-top">
          <h1 className="learn-heading">Home</h1>
          <LearnAvatarMenu />
        </header>

        <div className="dash-bento dash-bento-compact">
          <article className="home-nba">
            {loadState === 'loading' ? (
              <p className="home-nba-message">Loading roadmap…</p>
            ) : null}

            {loadState === 'error' || loadState === 'empty' ? (
              <header className="home-nba-head">
                <h2 className="home-nba-title">Your roadmap</h2>
                <p className="home-nba-hint">{error}</p>
              </header>
            ) : null}

            {loadState === 'ready' && doc ? (
              <>
                <header className="home-nba-head">
                  <h2 className="home-nba-title">Your roadmap</h2>
                  {todayMeta ? (
                    <p className="home-nba-hint">
                      Today · {todayMeta.totalMins || 0} min
                      {progress?.topicsCompleted != null
                        ? ` · ${progress.topicsCompleted}/${progress.topicsTotal} topics done`
                        : ''}
                      {doc?.goal?.exam ? ` · ${doc.goal.exam}` : ''}
                    </p>
                  ) : null}
                </header>

                <div className="home-nba-subjects">
                  {subjectGroups.length === 0 ? (
                    <p className="home-nba-message">No roadmap topics yet.</p>
                  ) : null}
                  {subjectGroups.map((group) => (
                    <section key={group.subject} className="home-nba-subject">
                      <h3 className="home-nba-subject-title">{group.subject}</h3>
                      <ol className="home-nba-list">
                        {group.steps.map((step, index) => {
                          const meta = stepTone(step.status);
                          const num = String(step.step ?? index + 1).padStart(2, '0');
                          const title = step.topic
                            ? `${step.chapterName || step.chapter.split(' · ')[0]} · ${step.topic}`
                            : step.chapter;
                          const subParts = [
                            step.dayLabel || meta.label,
                            step.estimatedTime ? `${step.estimatedTime} min` : null,
                            meta.locked && step.unlockCondition
                              ? step.unlockCondition
                              : null,
                          ].filter(Boolean);

                          return (
                            <li
                              key={`${group.subject}-${step.topicId || step.step}-${step.chapter}`}
                              className={`home-nba-row tone-${meta.tone}`}
                            >
                              <div className="home-nba-num" aria-hidden="true">
                                {num}
                              </div>
                              <div className="home-nba-row-body">
                                <h3>{title}</h3>
                                <p>{subParts.join(' · ')}</p>
                              </div>
                              {meta.tone === 'next' ? (
                                <button
                                  type="button"
                                  className="home-nba-start"
                                  onClick={() => openJourney(step.step, group.subject, step)}
                                >
                                  Start
                                </button>
                              ) : meta.locked ? (
                                <span
                                  className="home-nba-lock"
                                  title="Locked"
                                  aria-label="Locked"
                                >
                                  🔒
                                </span>
                              ) : (
                                <span className="home-nba-check" aria-label="Completed">
                                  ✓
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    </section>
                  ))}
                </div>
              </>
            ) : null}
          </article>

          <LiveClassCarousel
            classes={liveSlides}
            masteryDocs={masteryDocs}
            loading={liveLoadState === 'loading'}
            emptyLabel={
              liveLoadState === 'error'
                ? 'Could not load live classes'
                : 'No upcoming live classes'
            }
          />

          <ProgressGraphs />
        </div>
      </div>
    </AppShell>
  );
}
