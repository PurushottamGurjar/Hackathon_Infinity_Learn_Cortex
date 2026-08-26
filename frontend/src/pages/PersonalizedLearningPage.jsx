import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import LearningMap from '../components/LearningMap';
import MissionDock from '../components/MissionDock';
import ConquerFX from '../components/ConquerFX';
import LessonSession from '../components/LessonSession';
import { useTheme } from '../themes/ThemeContext';
import { getSubjectNodeImages } from '../themes/subjectNodeImages';
import { useAuth } from '../auth/AuthContext';
import {
  completeRoadmapChapter,
  fetchSubjectPlan,
  mapRoadmapToMissions,
} from '../api/roadmap';
import {
  extractChapters,
  fetchSubjectData,
  mapChapterTopicsToMissions,
} from '../api/selflearn';
import { fetchPersonalizedCoach } from '../api/personalized';
import PersonalizedCoach from '../components/personalized/PersonalizedCoach';
import LearnAvatarMenu from '../components/LearnAvatarMenu';
import {
  fetchJourneyProgress,
  completeJourneyTopic,
  applyJourneyProgress,
} from '../api/journeyProgress';
import { filterSubjectsByGoal, subjectNamesForGoal } from '../utils/subjectsByGoal';
import { getStoredCourse, getStoredTargetExam } from '../api/auth';

const ALL_SUBJECTS = [
  {
    id: 'physics',
    name: 'Physics',
    tone: 'phys',
    icon: (
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <path
          d="M24 8C18 14 16 20 16 26C16 32 19.5 38 24 40C28.5 38 32 32 32 26C32 20 30 14 24 8Z"
          fill="none"
          stroke="#D4A017"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="26" r="3" fill="#D4A017" />
        <path d="M24 8V14" stroke="#D4A017" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'chemistry',
    name: 'Chemistry',
    tone: 'chem',
    icon: (
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <path
          d="M20 8V22L12 36C10.5 38.5 12.3 42 15.3 42H32.7C35.7 42 37.5 38.5 36 36L28 22V8"
          fill="none"
          stroke="#2B6DE5"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M18 8H30" stroke="#2B6DE5" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M16 32H32" stroke="#2B6DE5" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
      </svg>
    ),
  },
  {
    id: 'mathematics',
    name: 'Mathematics',
    tone: 'math',
    icon: (
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <path
          d="M12 36L22 12H26L36 36"
          fill="none"
          stroke="#E67E22"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M16 28H32" stroke="#E67E22" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M30 14L36 10L40 16" fill="none" stroke="#E67E22" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'biology',
    name: 'Biology',
    tone: 'bio',
    icon: (
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <path
          d="M24 8C18 14 14 20 14 28C14 36 18 42 24 44C30 42 34 36 34 28C34 20 30 14 24 8Z"
          fill="none"
          stroke="#27AE60"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M24 16V36" stroke="#27AE60" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M18 22C20 24 22 26 24 26C26 26 28 24 30 22" stroke="#27AE60" strokeWidth="2" fill="none" />
      </svg>
    ),
  },
];

/**
 * /learn/personalized-learning
 * Subject picker → plan API → full-screen topic path (same route, not Journey).
 */
export default function PersonalizedLearningPage() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const subjectParam = searchParams.get('subject');
  const topicParam = searchParams.get('topic');
  const topicIdParam = searchParams.get('topicId');
  const chapterIdParam = searchParams.get('chapterId');
  const selfLearnParam = searchParams.get('selfLearn') === '1';
  const selfLearnState = location.state?.selfLearn ? location.state : null;


  const goalSource =
    user?.course ||
    user?.stream ||
    user?.targetExam ||
    getStoredCourse() ||
    getStoredTargetExam();
  const SUBJECTS = useMemo(
    () => filterSubjectsByGoal(ALL_SUBJECTS, goalSource),
    [goalSource],
  );
  const subjectNames = useMemo(
    () => subjectNamesForGoal(goalSource),
    [goalSource],
  );
  const primarySubject = SUBJECTS[0]?.name || subjectNames[0] || 'Physics';
  const [missions, setMissions] = useState([]);
  const missionsRef = useRef(missions);
  missionsRef.current = missions;

  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [conqueringId, setConqueringId] = useState(null);
  const [fx, setFx] = useState(null);
  const [lesson, setLesson] = useState(null);
  const sessionRef = useRef(null);
  const [travel, setTravel] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [subjectLabel, setSubjectLabel] = useState(subjectParam || '');
  const [trackLabel, setTrackLabel] = useState('');
  const [pathChapter, setPathChapter] = useState('');
  const [coach, setCoach] = useState(null);
  const [coachLoading, setCoachLoading] = useState(true);
  const [coachError, setCoachError] = useState('');

  const showPath = Boolean(subjectParam);

  const selected = missions.find((m) => m.id === selectedId) ?? null;
  const realmNames = useMemo(() => {
    const fromMissions = missions.map((m) => m.category).filter(Boolean);
    if (fromMissions.length) return fromMissions;
    return theme.realmNames;
  }, [missions, theme.realmNames]);
  const realmNamesRef = useRef(realmNames);
  realmNamesRef.current = realmNames;

  const nodeImages = useMemo(
    () => getSubjectNodeImages(subjectLabel || subjectParam),
    [subjectLabel, subjectParam],
  );

  const active = missions.find((m) => m.status === 'active');
  const doneCount = missions.filter((m) => m.status === 'done').length;
  const progressPct = Math.round((doneCount / Math.max(1, missions.length)) * 100);
  const pathComplete =
    missions.length > 0 && doneCount === missions.length && progressPct === 100;

  const kicker = useMemo(() => {
    const left = String(subjectLabel || subjectParam || 'Subject').toUpperCase();
    const right = String(trackLabel || 'Path').toUpperCase();
    return `${left} · ${right}`;
  }, [subjectLabel, trackLabel, subjectParam]);

  function openSubjectPath(subjectName, topicName) {
    const match = SUBJECTS.find(
      (s) => s.name.toLowerCase() === String(subjectName || '').toLowerCase(),
    );
    const params = { subject: match?.name || subjectName || 'Physics' };
    const topic = String(topicName || '').trim();
    if (topic) params.topic = topic;
    setSearchParams(params);
  }

  function handleCoachFocus(focus) {
    openSubjectPath(focus?.subject || 'Physics', focus?.concept || focus?.topic);
  }

  useEffect(() => {
    if (subjectParam) return undefined;
    const studentId = user?.studentId;
    if (!studentId) {
      setCoachError('Student profile missing. Please log in again.');
      setCoachLoading(false);
      return undefined;
    }

    let cancelled = false;
    setCoachLoading(true);
    setCoachError('');
    fetchPersonalizedCoach(studentId)
      .then((data) => {
        if (!cancelled) setCoach(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setCoach(null);
          setCoachError(err?.message || 'Could not load personalized coach');
        }
      })
      .finally(() => {
        if (!cancelled) setCoachLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [subjectParam, user?.studentId]);

  useEffect(() => {
    if (!subjectParam) {
      setMissions([]);
      setSelectedId(null);
      setPathChapter('');
      setLoading(false);
      setError('');
      return;
    }

    const studentId = user?.studentId;
    if (!studentId) {
      setError('Student profile missing. Please log in again.');
      setLoading(false);
      return;
    }

    const seeded =
      location.state?.selfLearn && location.state?.missions?.length
        ? location.state
        : null;
    const isSelfLearnChapter = Boolean(seeded || (selfLearnParam && chapterIdParam));

    let cancelled = false;
    setLoading(true);
    setError('');
    setSubjectLabel(subjectParam);

    (async () => {
      try {
        // Learn flow: chapter topics as map nodes (+ restore on refresh via chapterId)
        if (isSelfLearnChapter) {
          let missions = seeded?.missions || null;
          let chapterName = seeded?.chapterName || '';
          let subject = seeded?.subject || subjectParam;

          if (!missions?.length) {
            const data = await fetchSubjectData(subjectParam);
            if (cancelled) return;
            const catalog = extractChapters(data, subjectParam);
            const chapter = (catalog.chapters || []).find(
              (c) => String(c.chapterId) === String(chapterIdParam),
            );
            if (!chapter) {
              setMissions([]);
              setSelectedId(null);
              setError('Chapter not found. Go back to Learn and start again.');
              return;
            }
            missions = mapChapterTopicsToMissions(
              chapter,
              catalog.subjectName || subject,
            );
            chapterName = chapter.chapterName || '';
            subject = catalog.subjectName || subject;
          }

          let progress = null;
          try {
            progress = await fetchJourneyProgress(studentId, subject);
          } catch {
            progress = null;
          }
          if (cancelled) return;

          const withProgress = applyJourneyProgress(missions, progress);
          setMissions(withProgress);
          setSelectedId(
            withProgress.find((m) => m.status === 'active')?.id ??
              withProgress[withProgress.length - 1]?.id ??
              withProgress[0]?.id ??
              null,
          );
          setSubjectLabel(subject);
          setTrackLabel(chapterName || 'Chapter path');
          setPathChapter(chapterName || '');
          return;
        }

        // Home / coach flow: Today + Tomorrow roadmap slots
        const plan = await fetchSubjectPlan(studentId, subjectParam);
        if (cancelled) return;

        const mapped = mapRoadmapToMissions(plan, {
          focusTopicId: topicIdParam,
          focusTopic: topicParam,
        });
        if (!mapped.length) {
          setMissions([]);
          setSelectedId(null);
          setError(`No roadmap topics for ${subjectParam} today. Check Home.`);
          return;
        }

        let progress = null;
        try {
          progress = await fetchJourneyProgress(studentId, subjectParam);
        } catch {
          progress = null;
        }
        if (cancelled) return;

        const withProgress = applyJourneyProgress(mapped, progress);
        setMissions(withProgress);
        setSelectedId(
          withProgress.find((m) => m.status === 'active')?.id ??
            withProgress[withProgress.length - 1]?.id ??
            withProgress[0]?.id ??
            null,
        );
        const categories = [
          ...new Set(withProgress.map((m) => m.category).filter(Boolean)),
        ];
        setTrackLabel(categories[0] || plan.subject || subjectParam);
        setSubjectLabel(plan.subject || subjectParam);
        setPathChapter('');
      } catch (err) {
        if (cancelled) return;
        setMissions([]);
        setSelectedId(null);
        setError(err?.message || 'Could not load learning path');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    subjectParam,
    topicParam,
    topicIdParam,
    chapterIdParam,
    selfLearnParam,
    user?.studentId,
    location.state,
  ]);

  const runTravel = useCallback((fromIndex, toIndex, total) => {
    return new Promise((resolve) => {
      const duration = 4200;
      const start = performance.now();
      const denom = Math.max(1, total - 1);
      const ARRIVAL = 1.1;
      const GONE_AT = 0.9;
      let settled = false;

      function finish() {
        if (settled) return;
        settled = true;
        setTravel(null);
        resolve();
      }

      setTravel({
        active: true,
        fromIndex,
        toIndex,
        progress: 0,
        pathProgress: fromIndex / denom,
        facing: 'right',
      });

      function frame(now) {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - (1 - t) ** 3;
        const fromP = fromIndex / denom;
        const toP = toIndex / denom;
        const pathProgress = fromP + (toP - fromP) * ARRIVAL * eased;

        if (eased >= GONE_AT) {
          finish();
          return;
        }

        setTravel({
          active: true,
          fromIndex,
          toIndex,
          progress: eased,
          pathProgress,
          facing: 'right',
        });

        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          finish();
        }
      }

      requestAnimationFrame(frame);
    });
  }, []);

  const finishMission = useCallback(
    async (missionId, starsEarned) => {
      const list = missionsRef.current;
      const current = list.find((m) => m.id === missionId);

      setFx(null);
      setLesson(null);
      setConqueringId(null);

      if (!current) {
        setBusy(false);
        return;
      }

      const idx = list.findIndex((m) => m.id === current.id);
      const next = list[idx + 1];
      const stars = Math.max(0, Math.min(3, starsEarned ?? 0));
      const studentId = user?.studentId;
      const subject = current.subject || subjectParam;
      const topicId =
        current.lesson?.topicId ||
        current.progressKey ||
        (current.title ? `title:${String(current.title).trim()}` : null);

      if (studentId && subject && topicId) {
        try {
          await completeJourneyTopic(studentId, { subject, topicId, stars });
        } catch (err) {
          console.warn('Could not persist journey progress', err);
        }
      }

      setMissions((prev) =>
        prev.map((m) => {
          if (m.id === current.id) return { ...m, status: 'done', stars };
          if (next && m.id === next.id) return { ...m, status: 'active' };
          return m;
        }),
      );

      if (next) {
        await runTravel(idx, idx + 1, list.length);
        const nextMission = { ...next, status: 'active' };
        setSelectedId(nextMission.id);

        // Horse arrived / vanished into the next node → auto-open next lesson.
        const realms = realmNamesRef.current;
        const payload = {
          mission: nextMission,
          realmName: realms?.[nextMission.id - 1] || nextMission.category,
          settled: false,
        };
        sessionRef.current = payload;
        setConqueringId(nextMission.id);
        if (nextMission.lesson) {
          setLesson(payload);
        } else {
          setFx(payload);
        }
        return;
      }

      setBusy(false);
    },
    [runTravel, subjectParam, user?.studentId],
  );

  const handleConquerDone = useCallback(async () => {
    const payload = sessionRef.current;
    if (!payload || payload.settled) return;
    payload.settled = true;
    sessionRef.current = null;
    await finishMission(payload.mission.id, 3);
  }, [finishMission]);

  const handleLessonDone = useCallback(
    async (stars) => {
      const payload = sessionRef.current;
      if (!payload || payload.settled) return;
      payload.settled = true;
      const wasRevision = Boolean(payload.isRevision);
      const missionId = payload.mission?.id;
      sessionRef.current = null;

      if (wasRevision) {
        setFx(null);
        setLesson(null);
        setConqueringId(null);
        const earned = Math.max(0, Math.min(3, stars ?? 0));
        if (missionId != null) {
          setMissions((prev) =>
            prev.map((m) =>
              m.id === missionId ? { ...m, status: 'done', stars: earned } : m,
            ),
          );
        }
        setBusy(false);
        return;
      }

      await finishMission(missionId, stars);
    },
    [finishMission],
  );

  const handleLessonClose = useCallback(() => {
    const payload = sessionRef.current;
    if (payload?.settled) return;
    sessionRef.current = null;
    setLesson(null);
    setConqueringId(null);
    setBusy(false);
  }, []);

  function openLessonSession(mission, { isRevision = false } = {}) {
    if (!mission?.lesson) {
      console.warn('No lesson content for', mission?.title);
      return;
    }
    const payload = {
      mission,
      realmName: realmNames?.[mission.id - 1] || mission.category,
      settled: false,
      isRevision,
      openedAt: Date.now(),
    };
    sessionRef.current = payload;
    setBusy(true);
    setConqueringId(mission.id);
    setLesson(payload);
  }

  function handleStart(mission) {
    if (busy || mission.status === 'locked') return;

    if (mission.status === 'done') {
      if (pathComplete) {
        handlePathDone();
        return;
      }
      // Revise anytime: video → quiz → mastery update (do not unlock next node)
      openLessonSession(mission, { isRevision: true });
      return;
    }

    openLessonSession(mission, { isRevision: false });
  }

  async function handlePathDone() {
    if (busy) return;
    const studentId = user?.studentId;
    const subject = subjectLabel || subjectParam;
    setBusy(true);
    try {
      if (studentId && subject) {
        await completeRoadmapChapter(studentId, {
          subject,
          chapter: pathChapter || undefined,
        });
      }
    } catch (err) {
      console.warn('Could not unlock next roadmap chapter', err);
    } finally {
      setBusy(false);
      navigate('/');
    }
  }

  function handleSubjectClick(subject) {
    openSubjectPath(subject.name);
  }

  function clearSubject() {
    if (selfLearnState?.subject || selfLearnParam || chapterIdParam) {
      const slug = String(
        selfLearnState?.subject || subjectLabel || subjectParam || '',
      ).toLowerCase();
      navigate(`/learn/${encodeURIComponent(slug)}/chapters`);
      return;
    }
    setSearchParams({});
    setMissions([]);
    setSelectedId(null);
    setError('');
    setBusy(false);
    setFx(null);
    setLesson(null);
  }

  if (showPath) {
    return (
      <>
        <AppShell panel={false}>
          <div className="journey-shell">
            <section className="il-panel journey-panel" aria-label="Personalized learning path">
              <header className="journey-header">
                <div className="journey-header-top">
                  <div className="journey-header-copy">
                    <button type="button" className="journey-back" onClick={clearSubject}>
                      <svg
                        className="journey-back-icon"
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M10 3.5L5.5 8L10 12.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      Back to{' '}
                      {selfLearnState || selfLearnParam || chapterIdParam
                        ? 'chapters'
                        : 'subjects'}
                    </button>
                    <h1 className="journey-title">Your Journey</h1>
                    <p className="journey-sub">
                      {loading ? (
                        'Loading your path…'
                      ) : error ? (
                        <span className="journey-error">{error}</span>
                      ) : (
                        <>
                          Current focus:{' '}
                          <strong>{active?.title ?? 'All chapters complete'}</strong>
                        </>
                      )}
                    </p>
                  </div>
                  <LearnAvatarMenu />
                </div>
                <div className="journey-header-bottom">
                  <p className="journey-kicker">{kicker}</p>
                  <div className="journey-meter" aria-label={`${progressPct}% complete`}>
                    <div className="journey-meter-text">
                      <span className="journey-meter-value">{progressPct}%</span>
                      <span className="journey-meter-label">path complete</span>
                    </div>
                    <div className="journey-meter-track">
                      <div
                        className="journey-meter-fill"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </header>

              {!loading && !error && missions.length > 0 ? (
                <LearningMap
                  missions={missions}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  travel={travel}
                  conqueringId={conqueringId}
                  realmNames={realmNames}
                  nodeImages={nodeImages}
                />
              ) : (
                <div className="journey-empty">
                  {loading ? 'Building your personalized path…' : error || 'No topics yet.'}
                </div>
              )}
            </section>
            {!loading && !error ? (
              <MissionDock
                mission={selected}
                onStart={handleStart}
                onDone={handlePathDone}
                pathComplete={pathComplete}
                busy={busy}
                realmNames={realmNames}
              />
            ) : null}
          </div>
        </AppShell>
        {lesson ? (
          <LessonSession
            key={`pl-lesson-${lesson.mission?.id}-${lesson.openedAt || 0}`}
            mission={lesson.mission}
            realmName={lesson.realmName}
            studentId={user?.studentId}
            subject={subjectLabel || subjectParam || lesson.mission?.subject}
            onComplete={handleLessonDone}
            onClose={handleLessonClose}
          />
        ) : null}
        {fx ? (
          <ConquerFX
            mission={fx.mission}
            realmName={fx.realmName}
            onComplete={handleConquerDone}
          />
        ) : null}
      </>
    );
  }

  return (
    <AppShell>
      <div className="learn-page pl-page">
        <header className="learn-top">
          <h1 className="learn-heading">Personalised Learning</h1>
          <LearnAvatarMenu />
        </header>

        <section className="learn-section pl-subjects-strip">
          <h2 className="learn-section-title">Open a subject path</h2>
          <div className="learn-subjects">
            {SUBJECTS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`learn-subject tone-${s.tone}`}
                onClick={() => handleSubjectClick(s)}
              >
                <span className="learn-subject-icon">{s.icon}</span>
                <span className="learn-subject-name">{s.name}</span>
              </button>
            ))}
          </div>
        </section>

        <PersonalizedCoach
          coach={coach}
          loading={coachLoading}
          error={coachError}
          onStartFocus={handleCoachFocus}
          onOpenSubject={openSubjectPath}
          onViewPlan={() => openSubjectPath(primarySubject)}
          subjects={subjectNames}
          goalSource={goalSource}
        />
      </div>
    </AppShell>
  );
}
