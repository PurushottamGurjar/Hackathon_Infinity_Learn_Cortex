import { useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell';
import { useAuth } from '../auth/AuthContext';
import { fetchStudentRoadmap, groupRoadmapBySubject } from '../api/roadmap';

function statusMeta(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'pending' || s === 'active' || s === 'in_progress') {
    return { label: 'Up next', locked: false, tone: 'next' };
  }
  if (s === 'completed' || s === 'done') {
    return { label: 'Completed', locked: false, tone: 'done' };
  }
  return { label: 'Locked', locked: true, tone: 'locked' };
}

/**
 * Roadmap — Infinity Learn chapter plan grouped by subject.
 */
export default function RoadmapPage() {
  const { user } = useAuth();
  const [doc, setDoc] = useState(null);
  const [loadState, setLoadState] = useState('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    const studentId = user?.studentId;
    if (!studentId) {
      setLoadState('empty');
      setError('No student linked to this account.');
      return;
    }

    let cancelled = false;
    setLoadState('loading');
    setError('');

    (async () => {
      try {
        const data = await fetchStudentRoadmap(studentId);
        if (cancelled) return;
        setDoc(data);
        setLoadState('ready');
      } catch (err) {
        if (cancelled) return;
        setError(err?.message || 'Failed to load roadmap');
        setLoadState('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.studentId]);

  const steps = doc?.roadmap ?? [];
  const subjectGroups = useMemo(() => groupRoadmapBySubject(steps), [steps]);
  const next = doc?.nextBestLearningAction;
  const status = doc?.currentStatus;
  const goal = doc?.goal;
  const progress = status?.overallProgress ?? 0;

  return (
    <AppShell>
      <div className="plan-page">
        <header className="plan-header">
          <div>
            <p className="plan-crumb">Learn / Roadmap</p>
            <h1 className="plan-title">Your Roadmap</h1>
            <p className="plan-sub">
              {goal
                ? `${goal.exam} · Rank target ${goal.targetRank}`
                : 'Personalized plan from your Cortex engine'}
            </p>
          </div>
          {user?.studentId ? (
            <span className="plan-student-chip">{user.studentId}</span>
          ) : null}
        </header>

        {loadState === 'loading' ? (
          <p className="plan-message">Loading roadmap…</p>
        ) : null}
        {loadState === 'error' || loadState === 'empty' ? (
          <p className="plan-message plan-message-error">{error}</p>
        ) : null}

        {loadState === 'ready' && doc ? (
          <div className="plan-layout">
            <div className="plan-main">
              {next ? (
                <div className="plan-next">
                  <p className="plan-next-label">Next best action · {next.priority}</p>
                  <h2>{next.concept}</h2>
                  <p>{next.reason}</p>
                  <p className="plan-next-meta">
                    ~{next.estimatedTime} min · expected +{next.expectedImprovement}%
                  </p>
                </div>
              ) : null}

              <div className="plan-subjects">
                {subjectGroups.map((group) => (
                  <section key={group.subject} className="plan-subject">
                    <h2 className="plan-subject-title">{group.subject}</h2>
                    <div className="plan-list">
                      {group.steps.map((step, index) => {
                        const meta = statusMeta(step.status);
                        const num = String(step.step ?? index + 1).padStart(2, '0');
                        return (
                          <article
                            key={`${group.subject}-${step.step}-${step.chapter}`}
                            className={`plan-row tone-${meta.tone}${meta.locked ? ' is-locked' : ''}`}
                          >
                            <div className="plan-num">{num}</div>
                            <div className="plan-row-body">
                              <h3>{step.chapter}</h3>
                              <p>
                                {meta.label}
                                {step.estimatedTime ? ` · ${step.estimatedTime} min` : ''}
                                {step.unlockCondition ? ` · ${step.unlockCondition}` : ''}
                              </p>
                            </div>
                            {meta.locked ? (
                              <span className="plan-lock" title="Locked" aria-label="Locked">
                                🔒
                              </span>
                            ) : meta.tone === 'done' ? (
                              <span className="plan-check" aria-label="Completed">
                                ✓
                              </span>
                            ) : (
                              <span className="plan-badge">Start</span>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>

            <aside className="plan-side">
              <div className="plan-summary">
                <p className="plan-summary-label">Progress</p>
                <h2>
                  {subjectGroups.length > 1
                    ? `${subjectGroups.length} subjects`
                    : subjectGroups[0]?.subject || 'Learning path'}
                </h2>
                <p className="plan-summary-count">{steps.length} chapters</p>
                <div className="plan-progress-track" aria-hidden="true">
                  <div className="plan-progress-fill" style={{ width: `${progress}%` }} />
                </div>
                <p className="plan-progress-text">{progress}% complete</p>
                {status ? (
                  <div className="plan-scores">
                    <div>
                      <span>Predicted</span>
                      <strong>{status.predictedScore}</strong>
                    </div>
                    <div>
                      <span>Target</span>
                      <strong>{status.targetScore}</strong>
                    </div>
                  </div>
                ) : null}
              </div>

              {doc.milestones?.length ? (
                <div className="plan-milestones">
                  <h3>Milestones</h3>
                  {doc.milestones.map((m) => (
                    <div key={m.title} className="plan-milestone">
                      <div className="plan-milestone-top">
                        <span>{m.title}</span>
                        <strong>{m.progress}%</strong>
                      </div>
                      <div className="plan-progress-track thin">
                        <div
                          className="plan-progress-fill"
                          style={{ width: `${m.progress}%` }}
                        />
                      </div>
                      <p>{m.reward}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </aside>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
