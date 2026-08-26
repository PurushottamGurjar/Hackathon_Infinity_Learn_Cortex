import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AppShell from '../components/AppShell';
import LearningMap from '../components/LearningMap';
import MissionDock from '../components/MissionDock';
import ConquerFX from '../components/ConquerFX';
import LessonSession from '../components/LessonSession';
import { useTheme } from '../themes/ThemeContext';
import { useAuth } from '../auth/AuthContext';
import { missions as initialMissions } from '../data/missions';

/**
 * Journey — default Biology path (unused by Personalized Learning).
 */
export default function JourneyPage() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const location = useLocation();

  const [missions, setMissions] = useState(initialMissions);
  const missionsRef = useRef(missions);
  missionsRef.current = missions;

  const [selectedId, setSelectedId] = useState(
    () => initialMissions.find((m) => m.status === 'active')?.id ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [conqueringId, setConqueringId] = useState(null);
  const [fx, setFx] = useState(null);
  const [lesson, setLesson] = useState(null);
  const sessionRef = useRef(null);
  const [travel, setTravel] = useState(null);

  const selected = missions.find((m) => m.id === selectedId) ?? null;
  const realmNames = theme.realmNames;
  const realmNamesRef = useRef(realmNames);
  realmNamesRef.current = realmNames;
  const active = missions.find((m) => m.status === 'active');
  const doneCount = missions.filter((m) => m.status === 'done').length;
  const progressPct = Math.round((doneCount / Math.max(1, missions.length)) * 100);

  useEffect(() => {
    const focusId = location.state?.focusId;
    if (focusId == null) return;
    setSelectedId(focusId);
  }, [location.state]);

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
    [runTravel],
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
      openLessonSession(mission, { isRevision: true });
      return;
    }

    openLessonSession(mission, { isRevision: false });
  }

  return (
    <>
      <AppShell panel={false}>
        <div className="journey-shell">
          <section className="il-panel journey-panel" aria-label="Learning journey">
            <header className="journey-header">
              <div>
                <p className="journey-kicker">Biology · Cell Structure</p>
                <h1 className="journey-title">Your Journey</h1>
                <p className="journey-sub">
                  Current focus:{' '}
                  <strong>{active?.title ?? 'All chapters complete'}</strong>
                </p>
              </div>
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
            </header>
            <LearningMap
              missions={missions}
              selectedId={selectedId}
              onSelect={setSelectedId}
              travel={travel}
              conqueringId={conqueringId}
              realmNames={realmNames}
            />
          </section>
          <MissionDock
            mission={selected}
            onStart={handleStart}
            busy={busy}
            realmNames={realmNames}
          />
        </div>
      </AppShell>
      {lesson ? (
        <LessonSession
          key={`journey-lesson-${lesson.mission?.id}-${lesson.openedAt || 0}`}
          mission={lesson.mission}
          realmName={lesson.realmName}
          studentId={user?.studentId}
          subject={lesson.mission?.subject || 'Biology'}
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
