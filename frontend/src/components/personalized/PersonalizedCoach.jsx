import { useEffect, useMemo, useState } from 'react';
import { subjectNamesForGoal } from '../../utils/subjectsByGoal';

const DEFAULT_SUBJECT_COLUMNS = ['Physics', 'Chemistry', 'Mathematics'];

function normalizeSubjectLabel(subject) {
  const raw = String(subject || '').trim();
  if (raw === 'Maths' || raw === 'Math') return 'Mathematics';
  if (raw === 'Bio') return 'Biology';
  return raw;
}

function WhyBlock({ items, open, onToggle }) {
  if (!items?.length) return null;
  return (
    <div className={`pl-why${open ? ' is-open' : ''}`}>
      <button type="button" className="pl-why-toggle" onClick={onToggle}>
        <span className="pl-why-label">Why am I seeing this?</span>
        <span className="pl-why-chevron" aria-hidden="true">
          {open ? '▴' : '▾'}
        </span>
      </button>
      {open ? (
        <ul>
          {items.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ConfidenceRing({ score, tone }) {
  const r = 36;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score));
  const offset = c - (pct / 100) * c;
  return (
    <div className={`pl-ring tone-${tone}`} aria-label={`${score}%`}>
      <svg viewBox="0 0 88 88" width="88" height="88">
        <circle className="pl-ring-track" cx="44" cy="44" r={r} />
        <circle
          className="pl-ring-fill"
          cx="44"
          cy="44"
          r={r}
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <strong>{score}%</strong>
    </div>
  );
}

function MasteryBar({ value }) {
  const pct = Math.max(0, Math.min(100, value));
  const tone = pct >= 70 ? 'good' : pct >= 50 ? 'warn' : 'risk';
  return (
    <div className={`pl-mastery-bar tone-${tone}`} aria-hidden="true">
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

function IconPlay() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M5 3.5L12.5 8L5 12.5V3.5Z" fill="currentColor" />
    </svg>
  );
}

function IconLink() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M10 13a5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 0 0-7.07-7.07L11 5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M14 11a5 5 0 0 0-7.07 0L4.8 13.12a5 5 0 1 0 7.07 7.07L13 19"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconRefresh() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20 12a8 8 0 1 1-2.3-5.6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M20 4v6h-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function IconScan() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M8 12h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function PrereqRecoveryCarousel({ items, focus, onStartFocus, whyKey, toggleWhy }) {
  const [index, setIndex] = useState(0);
  const total = items.length;

  useEffect(() => {
    setIndex(0);
  }, [total]);

  useEffect(() => {
    if (total <= 1) return undefined;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % total);
    }, 3000);
    return () => window.clearInterval(id);
  }, [total]);

  if (!total) return null;

  return (
    <div className="pl-prereq-carousel">
      <div className="pl-prereq-viewport">
        <div
          className="pl-prereq-track"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {items.map((item) => (
            <div className="pl-prereq-slide" key={`${item.subject}-${item.prerequisite}`}>
              <article className="pl-prereq">
                <div className="pl-prereq-mark" aria-hidden="true">
                  <IconLink />
                </div>
                <div className="pl-prereq-body-wrap">
                  <div className="pl-block-head">
                    <h3>
                      Prerequisite Recovery
                      <span className="pl-prereq-subject"> · {item.subject}</span>
                    </h3>
                    <p className="pl-priority-tag">High priority</p>
                  </div>
                  <p className="pl-prereq-flow">
                    <span>{item.currentTopic}</span>
                    <span className="pl-prereq-arrow" aria-hidden="true">
                      ← needs
                    </span>
                    <span className="is-key">{item.prerequisite}</span>
                  </p>
                  <p className="pl-prereq-body">{item.reason}</p>
                  <div className="pl-prereq-foot">
                    <span className="pl-rail-meta">{item.estimatedTime} mins</span>
                    <button
                      type="button"
                      className="pl-cta"
                      onClick={() =>
                        onStartFocus?.({
                          ...focus,
                          concept: item.prerequisite,
                          subject: item.subject || 'Physics',
                        })
                      }
                    >
                      {item.cta}
                    </button>
                  </div>
                  <WhyBlock
                    items={item.why}
                    open={whyKey === `prereq-${item.subject}`}
                    onToggle={() => toggleWhy(`prereq-${item.subject}`)}
                  />
                </div>
              </article>
            </div>
          ))}
        </div>
      </div>

      {total > 1 ? (
        <div className="pl-prereq-dots">
          {items.map((item, i) => (
            <button
              key={item.subject}
              type="button"
              className={`pl-subj-dot${i === index ? ' is-active' : ''}`}
              onClick={() => setIndex(i)}
              aria-label={`Show ${item.subject}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SubjectWeakCarousel({ subject, lectures, onOpenSubject }) {
  const [index, setIndex] = useState(0);
  const total = lectures.length;
  const current = lectures[Math.min(index, Math.max(0, total - 1))] || null;
  const canSlide = total > 1;

  if (!total) {
    return (
      <div className="pl-subj-col">
        <div className="pl-subj-col-head">
          <h4>{subject}</h4>
          <span>0</span>
        </div>
        <div className="pl-subj-carousel">
          <span className="pl-subj-nav-spacer" aria-hidden="true" />
          <div className="pl-subj-empty">No weak concepts right now</div>
          <span className="pl-subj-nav-spacer" aria-hidden="true" />
        </div>
      </div>
    );
  }

  function prev() {
    if (!canSlide) return;
    setIndex((i) => (i - 1 + total) % total);
  }

  function next() {
    if (!canSlide) return;
    setIndex((i) => (i + 1) % total);
  }

  return (
    <div className="pl-subj-col">
      <div className="pl-subj-col-head">
        <h4>{subject}</h4>
        <span>
          {index + 1}/{total}
        </span>
      </div>

      <div className="pl-subj-carousel">
        <button
          type="button"
          className={`pl-subj-nav${canSlide ? '' : ' is-hidden'}`}
          onClick={prev}
          disabled={!canSlide}
          aria-label={`Previous ${subject} lecture`}
          tabIndex={canSlide ? 0 : -1}
        >
          ‹
        </button>

        <article className="pl-rail-card pl-subj-card" key={`${subject}-${current.concept}`}>
          <div className="pl-rail-top">
            <strong>{current.concept}</strong>
            <span className="pl-mastery">Mastery {current.mastery}%</span>
          </div>
          <MasteryBar value={current.mastery} />
          <p className="pl-rail-title">{current.title}</p>
          <p className="pl-rail-meta">{current.durationMins} mins</p>
          <p className="pl-rail-reason">{current.reason}</p>
          <button
            type="button"
            className="pl-cta ghost"
            onClick={() =>
              onOpenSubject?.(current.subject || subject, current.concept)
            }
          >
            <IconPlay />
            {current.cta}
          </button>
        </article>

        <button
          type="button"
          className={`pl-subj-nav${canSlide ? '' : ' is-hidden'}`}
          onClick={next}
          disabled={!canSlide}
          aria-label={`Next ${subject} lecture`}
          tabIndex={canSlide ? 0 : -1}
        >
          ›
        </button>
      </div>
    </div>
  );
}

/**
 * AI coach board — visually led, action-first Personalized Learning.
 */
export default function PersonalizedCoach({
  coach,
  loading,
  error,
  onStartFocus,
  onOpenSubject,
  onViewPlan,
  subjects,
  goalSource,
}) {
  const [whyKey, setWhyKey] = useState('');

  const subjectColumns = useMemo(() => {
    if (Array.isArray(subjects) && subjects.length) {
      return subjects.map((s) =>
        typeof s === 'string' ? normalizeSubjectLabel(s) : normalizeSubjectLabel(s?.name),
      );
    }
    return subjectNamesForGoal(goalSource) || DEFAULT_SUBJECT_COLUMNS;
  }, [subjects, goalSource]);

  const journey = coach?.learningJourney || [];
  const focus = coach?.focusToday;
  const lectures = coach?.weakConceptLectures || [];
  const lecturesBySubject = useMemo(() => {
    const fromApi = coach?.weakConceptLecturesBySubject;
    if (Array.isArray(fromApi) && fromApi.length) {
      const map = new Map(
        fromApi.map((g) => [
          normalizeSubjectLabel(g.subject),
          g.lectures || [],
        ]),
      );
      return subjectColumns.map((subject) => ({
        subject,
        lectures: map.get(subject) || [],
      }));
    }

    function guessSubject(lec) {
      let subject = normalizeSubjectLabel(lec.subject || '');
      if (subjectColumns.includes(subject)) return subject;
      const name = String(lec.concept || lec.title || '').toLowerCase();
      if (/atomic|bond|goc|periodic|organic|chemical/.test(name)) return 'Chemistry';
      if (
        /cell|tissue|genetics|ecology|photosynth|respiration|human physio|plant|reproduction|biomolecule|digestion|circulat|nervous|hormone|enzyme|dna|rna|mitosis|meiosis/.test(
          name,
        )
      ) {
        return subjectColumns.includes('Biology') ? 'Biology' : 'Physics';
      }
      if (/matrix|matrices|determinant|limit|differentiat|calculus|algebra/.test(name)) {
        return subjectColumns.includes('Mathematics') ? 'Mathematics' : 'Physics';
      }
      return 'Physics';
    }

    const buckets = Object.fromEntries(subjectColumns.map((s) => [s, []]));
    for (const lec of lectures) {
      const subject = guessSubject(lec);
      if (!buckets[subject]) continue;
      buckets[subject].push({ ...lec, subject });
    }
    return subjectColumns.map((subject) => ({
      subject,
      lectures: buckets[subject] || [],
    }));
  }, [coach?.weakConceptLecturesBySubject, lectures, subjectColumns]);

  const prereq = coach?.prerequisiteRecovery;
  const prereqItems = useMemo(() => {
    const allowed = new Set(subjectColumns);
    const fromApi = coach?.prerequisiteRecoveryBySubject;
    if (Array.isArray(fromApi) && fromApi.length) {
      return fromApi.filter(
        (item) =>
          item?.prerequisite &&
          item?.currentTopic &&
          allowed.has(normalizeSubjectLabel(item.subject)),
      );
    }
    if (prereq && allowed.has(normalizeSubjectLabel(prereq.subject))) {
      return [prereq];
    }
    return prereq ? [prereq] : [];
  }, [coach?.prerequisiteRecoveryBySubject, prereq, subjectColumns]);

  const revision = coach?.smartRevision;
  const mistakes = coach?.similarMistakes;
  // const confidence = coach?.confidenceMeter || [];
  // const impact = coach?.rankImpact;

  const journeyHint = useMemo(() => {
    const weak = journey.find((n) => n.status === 'weak');
    if (weak) return `Fix ${weak.concept} before moving ahead.`;
    return 'Your foundation is improving — keep the streak.';
  }, [journey]);

  function toggleWhy(key) {
    setWhyKey((prev) => (prev === key ? '' : key));
  }

  if (loading) {
    return (
      <div className="pl-coach">
        <div className="pl-skeleton" aria-busy="true">
          <div className="pl-skel-block tall" />
          <div className="pl-skel-row">
            <div className="pl-skel-block" />
            <div className="pl-skel-block" />
            <div className="pl-skel-block" />
          </div>
          <div className="pl-skel-block mid" />
        </div>
        <p className="pl-loading">Cortex is preparing your coach board…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pl-coach">
        <p className="pl-error">{error}</p>
      </div>
    );
  }

  if (!coach) return null;

  return (
    <div className="pl-coach">
      <div className="pl-atmosphere" aria-hidden="true" />

      {/* AI Learning Journey — temporarily hidden
      <section className="pl-journey pl-enter" aria-label="AI learning journey" style={{ '--d': '0ms' }}>
        <div className="pl-section-head">
          <div>
            <p className="pl-eyebrow">Knowledge path</p>
            <h2>AI Learning Journey</h2>
          </div>
          <p className="pl-section-hint">{journeyHint}</p>
        </div>

        <div className="pl-journey-stage">
          <ol className="pl-journey-track">
            {journey.map((node, i) => (
              <li key={node.concept} className={`pl-journey-node status-${node.status}`}>
                {i > 0 ? (
                  <span className="pl-journey-link" aria-hidden="true">
                    <i />
                  </span>
                ) : null}
                <button
                  type="button"
                  className="pl-journey-card"
                  onClick={() =>
                    onOpenSubject?.(node.subject || 'Physics', node.concept)
                  }
                >
                  <span className="pl-journey-index">{String(i + 1).padStart(2, '0')}</span>
                  <span className="pl-journey-dot" aria-hidden="true" />
                  <strong>{node.concept}</strong>
                  <span className="pl-journey-status">{node.label}</span>
                </button>
              </li>
            ))}
          </ol>
          <ul className="pl-journey-legend">
            <li>
              <i className="dot weak" /> Needs attention
            </li>
            <li>
              <i className="dot ready" /> Ready soon
            </li>
            <li>
              <i className="dot locked" /> Locked ahead
            </li>
          </ul>
        </div>
      </section>
      */}

      {/* Today's Focus */}
      <section
        className="pl-focus pl-enter"
        aria-label="Today's AI focus"
        style={{ '--d': '80ms' }}
      >
        <div className="pl-focus-glow" aria-hidden="true" />
        <div className="pl-focus-main">
          <div className="pl-focus-copy">
            <div className="pl-focus-badges">
              <p className="pl-chip">Today&apos;s focus</p>
              <span className={`pl-priority-pill prio-${String(focus?.priority || 'high').toLowerCase()}`}>
                {focus?.priority || 'High'}
              </span>
            </div>
            <h2>{focus?.title}</h2>
            <p className="pl-focus-reason">{focus?.reason}</p>
            <WhyBlock
              items={focus?.why}
              open={whyKey === 'focus'}
              onToggle={() => toggleWhy('focus')}
            />
          </div>

          <div className="pl-focus-side">
            <div className="pl-time-badge">
              <span>Est. time</span>
              <strong>{focus?.estimatedTime}</strong>
              <em>min</em>
            </div>
            <button
              type="button"
              className="pl-cta primary"
              onClick={() => onStartFocus?.(focus)}
            >
              <IconPlay />
              {focus?.cta || 'Continue Learning'}
            </button>
          </div>
        </div>
      </section>

      {/* Recommendations */}
      <section
        className="pl-recs pl-enter"
        aria-label="AI recommendations"
        style={{ '--d': '140ms' }}
      >
        {/* <div className="pl-section-head">
          <div>
            <p className="pl-eyebrow">Coach picks</p>
            <h2>AI Recommendations</h2>
          </div>
          <p className="pl-section-hint">Recovery actions ranked by impact.</p>
        </div> */}

        <div className="pl-block">
          <div className="pl-block-head">
            <h3>Weak Concept Lectures</h3>
            {/* <p>One carousel per subject — swipe through weak topics.</p> */}
          </div>
          <div className="pl-subj-grid">
            {lecturesBySubject.map((group) => (
              <SubjectWeakCarousel
                key={group.subject}
                subject={group.subject}
                lectures={group.lectures}
                onOpenSubject={onOpenSubject}
              />
            ))}
          </div>
        </div>

        {prereqItems.length ? (
          <PrereqRecoveryCarousel
            items={prereqItems}
            focus={focus}
            onStartFocus={onStartFocus}
            whyKey={whyKey}
            toggleWhy={toggleWhy}
          />
        ) : null}

        <div className="pl-duo">
          {revision ? (
            <article className="pl-panel pl-revision">
              <div className="pl-panel-icon" aria-hidden="true">
                <IconRefresh />
              </div>
              <div className="pl-block-head">
                <h3>Smart Revision</h3>
              </div>
              <h4>{revision.concept}</h4>
              <div className="pl-stat-row">
                <div>
                  <span>Last revised</span>
                  <strong>{revision.lastRevisedDays}d ago</strong>
                </div>
                <div>
                  <span>Retention</span>
                  <strong className="is-warn">{revision.retention}%</strong>
                </div>
              </div>
              <div className="pl-retention-track" aria-hidden="true">
                <i style={{ width: `${revision.retention}%` }} />
              </div>
              <p className="pl-rail-reason">{revision.recommendation}</p>
              <WhyBlock
                items={revision.why}
                open={whyKey === 'revision'}
                onToggle={() => toggleWhy('revision')}
              />
              <button
                type="button"
                className="pl-cta ghost"
                onClick={() =>
                  onStartFocus?.({
                    concept: revision.concept,
                    subject: revision.subject || focus?.subject || subjectColumns[0] || 'Physics',
                    title: `Revise ${revision.concept}`,
                  })
                }
              >
                {revision.cta}
              </button>
            </article>
          ) : null}

          {mistakes ? (
            <article className="pl-panel pl-diagnosis">
              <div className="pl-panel-icon" aria-hidden="true">
                <IconScan />
              </div>
              <div className="pl-block-head">
                <h3>Similar Mistakes</h3>
                <p>Pattern from recent quizzes</p>
              </div>
              <div className="pl-stat-row">
                <div>
                  <span>Concept</span>
                  <strong>{mistakes.concept}</strong>
                </div>
                <div>
                  <span>Seen in</span>
                  <strong>{mistakes.quizCount} quizzes</strong>
                </div>
              </div>
              <p className="pl-rail-reason">{mistakes.reason}</p>
              <p className="pl-rail-title">{mistakes.lectureTitle}</p>
              <WhyBlock
                items={mistakes.why}
                open={whyKey === 'mistakes'}
                onToggle={() => toggleWhy('mistakes')}
              />
              <button
                type="button"
                className="pl-cta ghost"
                onClick={() =>
                  onOpenSubject?.(
                    mistakes.subject || focus?.subject || subjectColumns[0] || 'Physics',
                    mistakes.concept,
                  )
                }
              >
                {mistakes.cta}
              </button>
            </article>
          ) : null}
        </div>
      </section>

      {/* Progress Insights — temporarily hidden
      <section
        className="pl-insights pl-enter"
        aria-label="Progress insights"
        style={{ '--d': '200ms' }}
      >
        <div className="pl-section-head">
          <div>
            <p className="pl-eyebrow">Signals</p>
            <h2>Progress Insights</h2>
          </div>
          <p className="pl-section-hint">Tap a subject ring to open its path.</p>
        </div>

        <div className="pl-insight-row">
          <article className="pl-confidence">
            <h3>Confidence Meter</h3>
            <div className="pl-rings">
              {confidence.map((row) => (
                <button
                  key={row.subject}
                  type="button"
                  className="pl-ring-item"
                  onClick={() => onOpenSubject?.(row.subject, row.concept)}
                >
                  <ConfidenceRing score={row.score} tone={row.tone} />
                  <span>{row.subject}</span>
                </button>
              ))}
            </div>
          </article>

          {impact ? (
            <article className="pl-impact">
              <h3>Estimated Rank Impact</h3>
              <p className="pl-impact-lead">
                If you improve <strong>{impact.improveConcept}</strong>
              </p>
              <ol className="pl-impact-chain">
                <li>
                  <span>Mechanics accuracy</span>
                  <strong>+{impact.accuracyLift}%</strong>
                </li>
                <li className="pl-impact-join" aria-hidden="true" />
                <li>
                  <span>Score lift</span>
                  <strong>+{impact.scoreLift} marks</strong>
                </li>
                <li className="pl-impact-join" aria-hidden="true" />
                <li className="is-goal">
                  <span>Closer to target</span>
                  <strong>{impact.goalLabel}</strong>
                </li>
              </ol>
              <WhyBlock
                items={impact.why}
                open={whyKey === 'impact'}
                onToggle={() => toggleWhy('impact')}
              />
              <button
                type="button"
                className="pl-cta primary"
                onClick={() => onViewPlan?.(impact)}
              >
                {impact.cta || 'View Impact'}
              </button>
            </article>
          ) : null}
        </div>
      </section>
      */}
    </div>
  );
}
