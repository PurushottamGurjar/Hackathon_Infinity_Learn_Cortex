import { useEffect, useMemo, useState } from 'react';
import { createCyotTest, fetchCyotAttempted, fetchCyotMeta } from '../../api/quiz';
import CyotStepper from './CyotStepper';
import openBookUrl from '../../assets/quiz/open-book.svg';
import arrowDownUrl from '../../assets/quiz/arrow-down.svg';

const VIEWS = {
  HOME: 'home',
  STEP1: 'step1',
  STEP2: 'step2',
  STEP3: 'step3',
  INSTRUCTIONS: 'instructions',
};

const CYOT_STEP_ITEMS = [
  { id: 1, title: 'Step 1:', subtitle: 'Choose the subject' },
  { id: 2, title: 'Step 2:', subtitle: 'Select the chapter' },
  {
    id: 3,
    title: 'Step 3:',
    subtitle: 'Select the time limit and number of questions',
  },
];

function crumbsForView(view) {
  const base = [
    { id: 'test', label: 'Test', action: 'hub' },
    { id: 'cyot', label: 'Create Your Own Test', action: 'home' },
  ];
  if (view === VIEWS.HOME) return base;
  if (view === VIEWS.INSTRUCTIONS) {
    return [...base, { id: 'instructions', label: 'Instructions', action: null }];
  }
  return [...base, { id: 'create', label: 'Create Test', action: null }];
}

/**
 * Create Your Own Test flow — OneApp-style wizard.
 * Opens directly on the CYOT home (no intermediate landing / Back to Quiz).
 * onNavChange(crumbs, actions) keeps the parent header breadcrumb in sync.
 */
export default function CyotFlow({ studentId, onBack, onStartExam, onNavChange }) {
  const [view, setView] = useState(VIEWS.HOME);
  const [homeTab, setHomeTab] = useState('tests');
  const [meta, setMeta] = useState({
    subjects: [],
    weakConcepts: [],
    durationOptions: [15, 20, 25, 30],
    questionOptions: [10, 15, 20, 25],
  });
  const [attempted, setAttempted] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [duration, setDuration] = useState(15);
  const [questionCount, setQuestionCount] = useState(10);
  const [openSubject, setOpenSubject] = useState(null);
  const [agreed, setAgreed] = useState(false);
  const [pendingQuiz, setPendingQuiz] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchCyotMeta(studentId)
      .then((data) => {
        if (!cancelled) setMeta(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  useEffect(() => {
    if (view !== VIEWS.HOME || homeTab !== 'attempted') return undefined;
    let cancelled = false;
    fetchCyotAttempted(studentId)
      .then((data) => {
        if (!cancelled) setAttempted(data.tests || []);
      })
      .catch(() => {
        if (!cancelled) setAttempted([]);
      });
    return () => {
      cancelled = true;
    };
  }, [view, homeTab, studentId]);

  const chapterOptions = useMemo(() => {
    const map = {};
    for (const s of meta.subjects || []) {
      if (subjects.includes(s.name)) {
        map[s.name] = s.chapters || [];
      }
    }
    return map;
  }, [meta.subjects, subjects]);

  function toggleSubject(name) {
    setSubjects((prev) => {
      const next = prev.includes(name)
        ? prev.filter((x) => x !== name)
        : [...prev, name];
      // drop chapters for deselected subjects
      const allowed = new Set();
      for (const s of meta.subjects || []) {
        if (next.includes(s.name)) {
          (s.chapters || []).forEach((c) => allowed.add(c));
        }
      }
      setChapters((chs) => chs.filter((c) => allowed.has(c)));
      return next;
    });
  }

  function toggleChapter(chapter) {
    setChapters((prev) =>
      prev.includes(chapter)
        ? prev.filter((c) => c !== chapter)
        : [...prev, chapter],
    );
  }

  function toggleAllChapters(subjectName, allChapters) {
    const allSelected = allChapters.every((c) => chapters.includes(c));
    if (allSelected) {
      setChapters((prev) => prev.filter((c) => !allChapters.includes(c)));
    } else {
      setChapters((prev) => [...new Set([...prev, ...allChapters])]);
    }
    setOpenSubject(subjectName);
  }

  async function handleCreateTest() {
    setError('');
    setLoading(true);
    try {
      const quiz = await createCyotTest({
        studentId,
        subjects,
        chapters,
        durationMinutes: duration,
        questionCount,
      });
      setPendingQuiz(quiz);
      setAgreed(false);
      setView(VIEWS.INSTRUCTIONS);
    } catch (err) {
      setError(err.message || 'Could not create test');
    } finally {
      setLoading(false);
    }
  }

  function proceedToExam() {
    if (!agreed || !pendingQuiz) return;
    onStartExam(pendingQuiz);
  }

  useEffect(() => {
    onNavChange?.(crumbsForView(view), {
      goHub: () => onBack?.(),
      goHome: () => setView(VIEWS.HOME),
    });
    // Intentionally omit onBack/onNavChange identity — parent keeps them stable via refs/callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const wizardStep =
    view === VIEWS.STEP1 ? 1 : view === VIEWS.STEP2 ? 2 : view === VIEWS.STEP3 ? 3 : 0;

  return (
    <div className="cyot">
      {error ? (
        <div className="qi-error" role="alert">
          {error}
        </div>
      ) : null}

      {view === VIEWS.HOME ? (
        <div className="cyot-home">
          <div className="cyot-home-main">
            <div className="cyot-pill-tabs">
              <button
                type="button"
                className={`cyot-pill${homeTab === 'tests' ? ' is-active' : ''}`}
                onClick={() => setHomeTab('tests')}
              >
                Tests
              </button>
              <button
                type="button"
                className={`cyot-pill${homeTab === 'attempted' ? ' is-active' : ''}`}
                onClick={() => setHomeTab('attempted')}
              >
                Attempted
              </button>
            </div>

            {homeTab === 'tests' ? (
              <div className="cyot-empty">
                <div className="cyot-empty-icon" aria-hidden="true">
                  <img src={openBookUrl} alt="" width={100} height={100} />
                </div>
                <h3>No test here yet!</h3>
                <p>
                  Start creating your tests to get started! You can also share the
                  tests with your friends and test your skills with them.
                </p>
              </div>
            ) : (
              <div className="cyot-attempted-list">
                {attempted.length ? (
                  attempted.map((t) => (
                    <article key={t.quizId} className="cyot-attempt-card">
                      <h4>{t.title}</h4>
                      <p>
                        {t.questionCount} Q · {t.durationMinutes} min ·{' '}
                        {(t.subjects || []).join(', ')}
                      </p>
                    </article>
                  ))
                ) : (
                  <p className="qi-muted">No attempted CYOT tests yet.</p>
                )}
              </div>
            )}
          </div>

          <aside className="cyot-steps-panel">
            <h3>In 3 simple steps!</h3>
            <div className="cyot-vector-wrap">
              <svg
                className="cyot-vector-bg"
                width="100%"
                height="100%"
                viewBox="0 0 380 624"
                preserveAspectRatio="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M195.115 31.2475C155.373 46.7295 121.5 41.2765 77 24.262C61.7401 18.4274 24.4201 5.51361 5.86993 21.0301C1.26056 24.8856 0 31.1966 0 37.2059V608.251C0 617.088 7.16344 624.251 16 624.251H364C372.837 624.251 380 617.088 380 608.251V33.4627C380 23.4749 375.802 13.5557 366.861 9.10304C317.897 -15.2834 236.065 15.295 195.115 31.2475Z"
                  fill="#67B0FF"
                />
              </svg>
              <div className="cyot-vector-content">
                <div className="cyot-steps-flow">
                  {CYOT_STEP_ITEMS.map((step, index) => (
                    <div key={step.id} className="cyot-step-item">
                      {index > 0 ? (
                        <div className="cyot-step-arrow" aria-hidden="true">
                          <img src={arrowDownUrl} alt="" width={16} height={20} />
                        </div>
                      ) : null}
                      <div className="cyot-step-box">
                        <strong>{step.title}</strong>
                        <span>{step.subtitle}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="cyot-create-btn"
                  onClick={() => {
                    setSubjects([]);
                    setChapters([]);
                    setDuration(15);
                    setQuestionCount(10);
                    setView(VIEWS.STEP1);
                  }}
                >
                  Create a new test
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {(view === VIEWS.STEP1 || view === VIEWS.STEP2 || view === VIEWS.STEP3) && (
        <div className="cyot-wizard">
          <div className="cyot-stepper-row">
            <CyotStepper totalSteps={3} currentStep={wizardStep} />
          </div>

          <div className="cyot-wizard-card">
            {view === VIEWS.STEP1 ? (
              <>
                <div className="cyot-wizard-head">
                  <h2>Step 1</h2>
                  <p>Select the subjects you want to include in your test</p>
                </div>
                <ul className="cyot-check-list">
                  {(meta.subjects || []).map((s) => (
                    <li key={s.name}>
                      <label>
                        <input
                          type="checkbox"
                          checked={subjects.includes(s.name)}
                          onChange={() => toggleSubject(s.name)}
                        />
                        <span>{s.name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="cyot-wizard-actions">
                  <button
                    type="button"
                    className="cyot-next-btn"
                    disabled={!subjects.length}
                    onClick={() => {
                      setOpenSubject(subjects[0] || null);
                      setView(VIEWS.STEP2);
                    }}
                  >
                    Next
                  </button>
                </div>
              </>
            ) : null}

            {view === VIEWS.STEP2 ? (
              <>
                <div className="cyot-wizard-head">
                  <h2>Step 2</h2>
                  <p>Select the chapters from the selected subject</p>
                </div>
                {subjects.map((name) => {
                  const list = chapterOptions[name] || [];
                  const open = openSubject === name;
                  return (
                    <div key={name} className="cyot-accordion">
                      <button
                        type="button"
                        className="cyot-accordion-head"
                        onClick={() =>
                          setOpenSubject((cur) => (cur === name ? null : name))
                        }
                      >
                        <span>{name}</span>
                        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
                      </button>
                      {open ? (
                        <ul className="cyot-check-list">
                          <li>
                            <label>
                              <input
                                type="checkbox"
                                checked={
                                  list.length > 0 &&
                                  list.every((c) => chapters.includes(c))
                                }
                                onChange={() => toggleAllChapters(name, list)}
                              />
                              <span>All Chapters</span>
                            </label>
                          </li>
                          {list.map((c, i) => (
                            <li key={c}>
                              <label>
                                <input
                                  type="checkbox"
                                  checked={chapters.includes(c)}
                                  onChange={() => toggleChapter(c)}
                                />
                                <span>
                                  {i + 1}. {c}
                                </span>
                              </label>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  );
                })}
                <div className="cyot-wizard-actions">
                  <button
                    type="button"
                    className="qi-btn qi-btn-ghost"
                    onClick={() => setView(VIEWS.STEP1)}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    className="cyot-next-btn"
                    disabled={!chapters.length}
                    onClick={() => setView(VIEWS.STEP3)}
                  >
                    Next
                  </button>
                </div>
              </>
            ) : null}

            {view === VIEWS.STEP3 ? (
              <>
                <div className="cyot-wizard-head">
                  <h2>Step 3</h2>
                  <p>Select the time limit and number of questions</p>
                </div>
                <div className="cyot-option-block">
                  <p>Duration of test</p>
                  <div className="cyot-option-pills">
                    {(meta.durationOptions || [15, 20, 25, 30]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`cyot-opt${duration === m ? ' is-selected' : ''}`}
                        onClick={() => setDuration(m)}
                      >
                        {m} mins
                      </button>
                    ))}
                  </div>
                </div>
                <div className="cyot-option-block">
                  <p>Number of questions</p>
                  <div className="cyot-option-pills">
                    {(meta.questionOptions || [10, 15, 20, 25]).map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`cyot-opt${
                          questionCount === n ? ' is-selected' : ''
                        }`}
                        onClick={() => setQuestionCount(n)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="cyot-wizard-actions">
                  <button
                    type="button"
                    className="qi-btn qi-btn-ghost"
                    onClick={() => setView(VIEWS.STEP2)}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    className="cyot-next-btn is-solid"
                    disabled={loading}
                    onClick={handleCreateTest}
                  >
                    {loading ? 'Generating with AI…' : 'Create Test'}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {view === VIEWS.INSTRUCTIONS ? (
        <div className="cyot-instructions">
          <h2>Instructions</h2>
          <ol className="cyot-instruction-list">
            <li>
              The clock has been set at the server and the countdown timer at the
              top right corner of screen will display the remaining time available
              for you to complete the examination.
            </li>
            <li>
              When the timer reaches zero, the examination will end by itself. You
              need not terminate the examination or submit your paper.
            </li>
            <li>
              The Question Palette displayed on the right side of screen will show
              the status of each question using one of the following symbols:
              <div className="cyot-legend-box">
                <div>
                  <span className="cyot-dot is-wrong" /> Incorrect
                </div>
                <div>
                  <span className="cyot-dot is-answered" /> Answered
                </div>
                <div>
                  <span className="cyot-dot is-not-answered" /> Not Answered
                </div>
                <div>
                  <span className="cyot-dot is-not-visited" /> Not Visited
                </div>
                <div>
                  <span className="cyot-dot is-review" /> Not Answered and Marked
                  for Review
                </div>
                <div>
                  <span className="cyot-dot is-review-ans" /> Answered and Marked
                  for Review
                </div>
              </div>
            </li>
            <li>
              You can click on the &gt; arrow to collapse the question palette and
              maximize the question window.
            </li>
            <li>
              To answer a question, click on the question number in the Question
              Palette.
            </li>
            <li>
              Click on <strong>Save & Next</strong> to save your answer and go to
              the next question.
            </li>
            <li>
              Click on <strong>Mark for Review & Next</strong> to mark and move
              ahead.
            </li>
            {pendingQuiz?.weakConceptsTargeted?.length ? (
              <li>
                This CYOT prioritizes your weak concepts:{' '}
                {pendingQuiz.weakConceptsTargeted.join(', ')}.
              </li>
            ) : null}
          </ol>

          <div className="cyot-agree-bar">
            <label>
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              I agree that I have read and understood all the instructions.
            </label>
            <button
              type="button"
              className="cyot-next-btn is-solid"
              disabled={!agreed}
              onClick={proceedToExam}
            >
              Proceed
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
