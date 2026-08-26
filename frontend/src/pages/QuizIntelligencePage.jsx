import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import LearnAvatarMenu from '../components/LearnAvatarMenu';
import { useAuth } from '../auth/AuthContext';
import { fetchQuizCatalog, startQuizPack, submitQuiz } from '../api/quiz';
import CyotFlow from '../components/quiz/CyotFlow';
import MathText from '../components/quiz/MathText';

const STEPS = {
  HUB: 'hub',
  CYOT: 'cyot',
  QUIZ: 'quiz',
  ANALYZING: 'analyzing',
  RESULTS: 'results',
};

const TEST_FOLD_CARDS = [
  {
    id: 'cyot',
    label: 'Create Your Own Tests (CYOT)',
    info: 'Build a custom AI test from subjects & chapters',
    ear: 'gold',
  },
  {
    id: 'weekly',
    label: 'Weekly Quiz',
    info: 'Short weekly checks to stay exam-ready',
    ear: 'orange',
  },
  {
    id: 'monthly',
    label: 'Monthly Exam',
    info: 'Full monthly assessments across chapters',
    ear: 'teal',
  },
  {
    id: 'ilts',
    label: 'ILTS Series',
    info: 'Infinity Learn Test Series for JEE mocks',
    ear: 'blue',
  },
];

const TYPE_LABELS = {
  weekly: 'Weekly Quiz',
  monthly: 'Monthly Exam',
  ilts: 'ILTS Series',
  cyot: 'CYOT',
};

const ANALYSIS_TICKS = [
  'Evaluating answers',
  'Concept accuracy',
  'Score summary',
  'Weak areas',
  'Study recommendations',
];

function typeBadgeClass(type) {
  if (type === 'weekly') return 'is-weekly';
  if (type === 'monthly') return 'is-monthly';
  if (type === 'ilts') return 'is-ilts';
  return 'is-cyot';
}

function statusClass(status) {
  if (status === 'weak') return 'is-weak';
  if (status === 'strong') return 'is-strong';
  if (status === 'locked') return 'is-locked';
  if (status === 'focus') return 'is-focus';
  return 'is-pending';
}

function statusGlyph(status) {
  if (status === 'weak') return '■';
  if (status === 'strong') return '●';
  if (status === 'locked') return '🔒';
  if (status === 'focus') return '◆';
  return '○';
}

export default function QuizIntelligencePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const studentId = user?.studentId || 'STU001';

  const initialTab = searchParams.get('type') || '';
  const [step, setStep] = useState(STEPS.HUB);
  const [tab, setTab] = useState(
    ['weekly', 'monthly', 'ilts'].includes(initialTab) ? initialTab : '',
  );
  const [catalog, setCatalog] = useState({ categories: [], quizzes: [] });
  const [activePack, setActivePack] = useState(null);
  const [quiz, setQuiz] = useState(null);
  const [index, setIndex] = useState(0);
  const [selections, setSelections] = useState({});
  const [marked, setMarked] = useState({});
  const [visited, setVisited] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysisTick, setAnalysisTick] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const submittingRef = useRef(false);
  const [headerCrumbs, setHeaderCrumbs] = useState([]);
  const cyotActionsRef = useRef({ goHub: () => {}, goHome: () => {} });

  const handleCyotNav = useCallback((crumbs, actions) => {
    setHeaderCrumbs(crumbs || []);
    if (actions) cyotActionsRef.current = actions;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchQuizCatalog()
      .then((data) => {
        if (!cancelled) setCatalog(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load quizzes');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (step !== STEPS.QUIZ) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s <= 0 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [step]);

  const timerLabel = useMemo(() => {
    const h = Math.floor(secondsLeft / 3600);
    const m = Math.floor((secondsLeft % 3600) / 60);
    const s = secondsLeft % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }, [secondsLeft]);

  const answeredCount = useMemo(
    () => Object.keys(selections).length,
    [selections],
  );

  const filteredQuizzes = useMemo(() => {
    const list = (catalog.quizzes || []).filter((q) => q.type !== 'chapter');
    if (!tab) return [];
    return list.filter((q) => q.type === tab);
  }, [catalog.quizzes, tab]);

  function exitToHub() {
    setStep(STEPS.HUB);
    setTab('');
    setSearchParams({});
    setHeaderCrumbs([]);
    setQuiz(null);
    setActivePack(null);
    setResult(null);
    setSelections({});
    setMarked({});
    setVisited({});
    setIndex(0);
    setSecondsLeft(0);
    setError('');
  }

  function beginFromPayload(data, packMeta = null) {
    submittingRef.current = false;
    setQuiz(data);
    setActivePack(packMeta || data);
    setIndex(0);
    setSelections({});
    setMarked({});
    const firstId = data.questions?.[0]?.questionId;
    setVisited(firstId ? { [firstId]: true } : {});
    setResult(null);
    setSecondsLeft((data.durationMinutes || 15) * 60);
    setStep(STEPS.QUIZ);
  }

  const changeTab = (next) => {
    setTab(next);
    setSearchParams(next ? { type: next } : {});
    if (next) {
      setHeaderCrumbs([
        { id: 'test', label: 'Test', action: 'hub' },
        { id: next, label: TYPE_LABELS[next] || next, action: null },
      ]);
    } else {
      setHeaderCrumbs([]);
    }
  };

  // Keep category breadcrumbs in sync when landing with ?type=
  useEffect(() => {
    if (step !== STEPS.HUB) return;
    if (!tab) {
      setHeaderCrumbs([]);
      return;
    }
    setHeaderCrumbs([
      { id: 'test', label: 'Test', action: 'hub' },
      { id: tab, label: TYPE_LABELS[tab] || tab, action: null },
    ]);
  }, [step, tab]);

  function onCrumbAction(action) {
    if (action === 'hub') {
      exitToHub();
      return;
    }
    if (action === 'home') {
      cyotActionsRef.current.goHome?.();
    }
  }

  function renderHeaderCrumbs(crumbs) {
    if (!crumbs?.length) {
      return <h1 className="learn-heading">Test</h1>;
    }
    return crumbs.map((c, i) => {
      const isLast = i === crumbs.length - 1;
      return (
        <span key={c.id} className="qi-crumb-seg">
          {i > 0 ? <span className="qi-crumb-sep"> / </span> : null}
          {isLast || !c.action ? (
            <span className="qi-crumb-current">{c.label}</span>
          ) : (
            <button
              type="button"
              className="qi-crumb-link"
              onClick={() => onCrumbAction(c.action)}
            >
              {c.label}
            </button>
          )}
        </span>
      );
    });
  }

  const beginQuiz = useCallback(
    async (pack) => {
      if (pack.status === 'upcoming') {
        setError('This test is upcoming. Please try when it goes live.');
        return;
      }
      setError('');
      setLoading(true);
      setActivePack(pack);
      try {
        const data = await startQuizPack(pack.quizId);
        beginFromPayload(data, pack);
      } catch (err) {
        setError(err.message || 'Failed to start quiz');
        setActivePack(null);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const currentQuestion = quiz?.questions?.[index] || null;
  const progressPct = quiz?.questions?.length
    ? Math.round(
        ((index + (selections[currentQuestion?.questionId] ? 0.35 : 0)) /
          quiz.questions.length) *
          100,
      )
    : 0;

  const selectOption = (questionId, key) => {
    setSelections((prev) => ({ ...prev, [questionId]: key }));
  };

  const goToQuestion = (i) => {
    const q = quiz?.questions?.[i];
    if (!q) return;
    setIndex(i);
    setVisited((prev) => ({ ...prev, [q.questionId]: true }));
  };

  const submitCurrentTest = async () => {
    if (!quiz?.questions?.length) return;
    if (submittingRef.current) return;
    submittingRef.current = true;
    setStep(STEPS.ANALYZING);
    setAnalysisTick(0);

    const tickTimer = setInterval(() => {
      setAnalysisTick((t) => Math.min(t + 1, ANALYSIS_TICKS.length));
    }, 450);

    try {
      const answers = quiz.questions
        .filter((question) => selections[question.questionId])
        .map((question) => ({
          questionId: question.questionId,
          selectedAnswer: selections[question.questionId],
        }));
      if (!answers.length) {
        throw new Error('Answer at least one question before submitting');
      }
      const data = await submitQuiz({
        studentId,
        answers,
        quizId: quiz.quizId || activePack?.quizId,
        quizType: quiz.type || activePack?.type || 'cyot',
      });
      await new Promise((r) => setTimeout(r, 2200));
      setResult(data);
      setStep(STEPS.RESULTS);
    } catch (err) {
      submittingRef.current = false;
      setError(err.message || 'Submit failed');
      setStep(STEPS.QUIZ);
    } finally {
      clearInterval(tickTimer);
    }
  };

  const saveAndNext = () => {
    if (!quiz?.questions?.length) return;
    const q = quiz.questions[index];
    if (!selections[q.questionId]) {
      setError('Select an answer to continue');
      return;
    }
    setError('');
    if (index < quiz.questions.length - 1) {
      goToQuestion(index + 1);
      return;
    }
    submitCurrentTest();
  };

  const markForReviewAndNext = () => {
    if (!quiz?.questions?.length) return;
    const q = quiz.questions[index];
    setMarked((prev) => ({ ...prev, [q.questionId]: true }));
    setError('');
    if (index < quiz.questions.length - 1) {
      goToQuestion(index + 1);
    }
  };

  const clearSelection = () => {
    if (!currentQuestion) return;
    setSelections((prev) => {
      const next = { ...prev };
      delete next[currentQuestion.questionId];
      return next;
    });
  };

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (step !== STEPS.QUIZ) return undefined;
    if (secondsLeft > 0) return undefined;
    submitCurrentTest();
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, step]);

  const goNext = saveAndNext;

  const inTest = step === STEPS.QUIZ;
  const totalQ = quiz?.questions?.length || 0;

  return (
    <AppShell>
      <div className={`qi-page${inTest ? ' is-testing' : ''}`}>
        {inTest ? (
          <header className="learn-top qi-test-header is-live">
            <div className="qi-test-header-left">
              <button
                type="button"
                className="qi-exit-btn"
                onClick={exitToHub}
                title="Back to Test"
              >
                ← Back
              </button>
              <h1 className="learn-heading qi-test-title">
                {quiz?.title || activePack?.title || 'Quiz'}
              </h1>
            </div>

            <div className="qi-test-header-center" aria-live="polite">
              <div className="qi-test-stat">
                <span className="qi-test-stat-k">Question</span>
                <span className="qi-test-stat-v">
                  {index + 1} / {totalQ}
                </span>
              </div>
              <div className="qi-test-stat-divider" aria-hidden="true" />
              <div className="qi-test-stat">
                <span className="qi-test-stat-k">Answered</span>
                <span className="qi-test-stat-v">
                  {answeredCount} / {totalQ}
                </span>
              </div>
              <div className="qi-test-stat-divider" aria-hidden="true" />
              <div
                className={`qi-test-stat qi-timer${secondsLeft <= 60 ? ' is-low' : ''}`}
              >
                <span className="qi-test-stat-k">Time left</span>
                <span className="qi-test-stat-v">{timerLabel}</span>
              </div>
            </div>

            <div className="qi-test-header-right">
              <LearnAvatarMenu />
            </div>
          </header>
        ) : (
          <header className="learn-top qi-crumb-header">
            <nav className="qi-crumb" aria-label="Breadcrumb">
              {step === STEPS.RESULTS ? (
                <>
                  <button
                    type="button"
                    className="qi-crumb-link"
                    onClick={exitToHub}
                  >
                    Test
                  </button>
                  <span className="qi-crumb-sep"> / </span>
                  <span className="qi-crumb-current">Test Analysis</span>
                </>
              ) : step === STEPS.ANALYZING ? (
                <>
                  <button
                    type="button"
                    className="qi-crumb-link"
                    onClick={exitToHub}
                  >
                    Test
                  </button>
                  <span className="qi-crumb-sep"> / </span>
                  <span className="qi-crumb-current">Evaluating…</span>
                </>
              ) : (
                renderHeaderCrumbs(headerCrumbs)
              )}
            </nav>
            <LearnAvatarMenu />
          </header>
        )}

        {error ? <div className="qi-error" role="alert">{error}</div> : null}

        {step === STEPS.CYOT ? (
          <CyotFlow
            studentId={studentId}
            onBack={exitToHub}
            onNavChange={handleCyotNav}
            onStartExam={(payload) => beginFromPayload(payload)}
          />
        ) : null}

        {step === STEPS.HUB && !tab ? (
          <div className="qi-hub">
            <h2 className="cyot-section-title">All Tests</h2>
            <div className="cyot-fold-grid">
              {TEST_FOLD_CARDS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  className={`cyot-fold-card ear-${card.ear}`}
                  title={card.info}
                  onClick={() => {
                    setError('');
                    if (card.id === 'cyot') {
                      setTab('');
                      setSearchParams({});
                      setStep(STEPS.CYOT);
                      return;
                    }
                    changeTab(card.id);
                  }}
                >
                  <span className="cyot-fold-lines" aria-hidden="true" />
                  <span className="cyot-fold-ear" aria-hidden="true" />
                  <span className="cyot-fold-label">{card.label}</span>
                  <span className="cyot-fold-info" title={card.info}>
                    i
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {step === STEPS.HUB && tab ? (
          <div className="qi-hub">
            <section className="qi-hub-list">
              {loading && !filteredQuizzes.length ? (
                <p className="qi-muted">Loading tests…</p>
              ) : null}

              <div className="qi-card-grid">
                {filteredQuizzes.map((pack) => {
                  const live = pack.status === 'live';
                  return (
                    <article
                      key={pack.quizId}
                      className={`qi-test-card${live ? '' : ' is-upcoming'}`}
                    >
                      <div className="qi-test-card-top">
                        <span
                          className={`qi-type-badge ${typeBadgeClass(pack.type)}`}
                        >
                          {TYPE_LABELS[pack.type] || pack.type}
                        </span>
                        <span className={`qi-status-pill is-${pack.status}`}>
                          {pack.status === 'live' ? 'Live' : 'Upcoming'}
                        </span>
                      </div>
                      <h3>{pack.title}</h3>
                      <p className="qi-test-sub">{pack.subtitle}</p>
                      <dl className="qi-test-meta">
                        <div>
                          <dt>Subject</dt>
                          <dd>{pack.subject}</dd>
                        </div>
                        <div>
                          <dt>Questions</dt>
                          <dd>{pack.questionCount}</dd>
                        </div>
                        <div>
                          <dt>Duration</dt>
                          <dd>{pack.durationMinutes} min</dd>
                        </div>
                        <div>
                          <dt>Marks</dt>
                          <dd>{pack.marks}</dd>
                        </div>
                      </dl>
                      <button
                        type="button"
                        className="qi-btn qi-btn-primary"
                        disabled={!live || loading}
                        onClick={() => beginQuiz(pack)}
                      >
                        {live ? 'Start Test' : 'Coming Soon'}
                      </button>
                    </article>
                  );
                })}
              </div>

              {!loading && !filteredQuizzes.length ? (
                <p className="qi-muted">No tests in this category yet.</p>
              ) : null}
            </section>
          </div>
        ) : null}

        {step === STEPS.QUIZ && currentQuestion ? (
          <section className="cyot-exam">
            <div className="cyot-exam-top">
              <div className="cyot-exam-subject">
                {quiz.subject || quiz.subjects?.[0] || 'Test'}
              </div>
              <div className="cyot-exam-timer">{timerLabel}</div>
              <div className="cyot-exam-top-right">
                <button
                  type="button"
                  className="cyot-nav-arrow"
                  disabled={index <= 0}
                  onClick={() => goToQuestion(index - 1)}
                >
                  ‹
                </button>
                <span>Q {index + 1}</span>
                <button
                  type="button"
                  className="cyot-nav-arrow"
                  disabled={index >= totalQ - 1}
                  onClick={() => goToQuestion(index + 1)}
                >
                  ›
                </button>
                <button
                  type="button"
                  className="cyot-submit-btn"
                  onClick={submitCurrentTest}
                >
                  Submit
                </button>
              </div>
            </div>

            <div className="cyot-exam-body">
              <div className="cyot-exam-main">
                <div className="cyot-q-head">
                  <h2>Q {index + 1}</h2>
                  <button
                    type="button"
                    className="cyot-clear-btn"
                    onClick={clearSelection}
                  >
                    Clear Selection
                  </button>
                </div>
                <h3 className="qi-question">
                  <MathText text={currentQuestion.question} />
                </h3>
                <ul className="qi-options">
                  {(currentQuestion.options || []).map((opt) => {
                    const selected =
                      selections[currentQuestion.questionId] === opt.key;
                    return (
                      <li key={opt.key}>
                        <button
                          type="button"
                          className={`qi-option${selected ? ' is-selected' : ''}`}
                          onClick={() =>
                            selectOption(currentQuestion.questionId, opt.key)
                          }
                        >
                          <span className="qi-option-key">{opt.key}</span>
                          <MathText text={opt.text} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="cyot-exam-footer">
                  <button
                    type="button"
                    className="cyot-mark-btn"
                    onClick={markForReviewAndNext}
                  >
                    Mark for Review & Next
                  </button>
                  <button
                    type="button"
                    className="cyot-next-btn is-solid"
                    onClick={goNext}
                  >
                    {index < totalQ - 1 ? 'Save & Next' : 'Save & Submit'}
                  </button>
                </div>
              </div>

              <aside className="cyot-palette">
                <h4>
                  {(quiz.subject || 'Questions')} ({totalQ})
                </h4>
                <div className="cyot-palette-grid">
                  {(quiz.questions || []).map((q, i) => {
                    const answered = Boolean(selections[q.questionId]);
                    const isMarked = Boolean(marked[q.questionId]);
                    const isVisited = Boolean(visited[q.questionId]);
                    let cls = 'is-not-visited';
                    if (isMarked && answered) cls = 'is-review-ans';
                    else if (isMarked) cls = 'is-review';
                    else if (answered) cls = 'is-answered';
                    else if (isVisited || i === index) cls = 'is-not-answered';
                    if (i === index) cls += ' is-current';
                    return (
                      <button
                        key={q.questionId}
                        type="button"
                        className={`cyot-palette-item ${cls}`}
                        onClick={() => goToQuestion(i)}
                      >
                        {i + 1}
                      </button>
                    );
                  })}
                </div>
                <ul className="cyot-palette-legend">
                  <li>
                    <span className="cyot-dot is-answered" /> Answered (
                    {Object.keys(selections).length})
                  </li>
                  <li>
                    <span className="cyot-dot is-not-answered" /> Not Answered (
                    {
                      (quiz.questions || []).filter(
                        (q) => visited[q.questionId] && !selections[q.questionId],
                      ).length
                    }
                    )
                  </li>
                  <li>
                    <span className="cyot-dot is-not-visited" /> Not Visited (
                    {
                      (quiz.questions || []).filter((q) => !visited[q.questionId])
                        .length
                    }
                    )
                  </li>
                  <li>
                    <span className="cyot-dot is-review" /> Marked for Review (
                    {Object.keys(marked).length})
                  </li>
                </ul>
              </aside>
            </div>
          </section>
        ) : null}

        {step === STEPS.ANALYZING ? (
          <section className="qi-panel qi-analyzing" aria-live="polite">
            <h2 className="qi-title">Evaluating your test</h2>
            <p className="qi-analyzing-sub">
              Completed {quiz?.questions?.length || 0} questions · Please wait…
            </p>
            <ul className="qi-analysis-list">
              {ANALYSIS_TICKS.map((label, i) => (
                <li key={label} className={i < analysisTick ? 'is-done' : ''}>
                  {i < analysisTick ? '✓' : '…'} {label}
                </li>
              ))}
            </ul>
            <p className="qi-analyzing-footer">Preparing your analysis…</p>
          </section>
        ) : null}

        {step === STEPS.RESULTS && result ? (
          <div className="qi-results">
            <section className="qi-panel">
              <h2 className="qi-title">
                {result.quizTitle || result.typeLabel || 'Test'} — Result
              </h2>
              <div className="qi-score-row">
                <div>
                  <span className="qi-meta-k">Score</span>
                  <p className="qi-score-big">
                    {result.summary?.marksScored ?? result.summary?.correctCount} /{' '}
                    {result.summary?.marksTotal ?? result.summary?.totalQuestions}
                  </p>
                </div>
                <div>
                  <span className="qi-meta-k">Accuracy</span>
                  <p className="qi-score-big">{result.summary?.scorePercent}%</p>
                </div>
                <div>
                  <span className="qi-meta-k">Correct</span>
                  <p className="qi-score-big">
                    {result.summary?.correctCount}/{result.summary?.totalQuestions}
                  </p>
                </div>
              </div>
            </section>

            <section className="qi-panel">
              <h2 className="qi-title">Concept Analysis</h2>
              <div className="qi-insight-cols">
                <div>
                  <h3>Strong</h3>
                  <ul className="qi-tag-list">
                    {(result.conceptAnalysis?.strongConcepts || []).map((c) => (
                      <li key={c} className="is-strong">
                        {c}
                      </li>
                    ))}
                    {!result.conceptAnalysis?.strongConcepts?.length ? (
                      <li className="qi-muted">None this round</li>
                    ) : null}
                  </ul>
                </div>
                <div>
                  <h3>Needs Improvement</h3>
                  <ul className="qi-tag-list">
                    {(result.conceptAnalysis?.weakConcepts || []).map((c) => (
                      <li key={c} className="is-weak">
                        {c}
                      </li>
                    ))}
                    {!result.conceptAnalysis?.weakConcepts?.length ? (
                      <li className="qi-muted">No critical gaps</li>
                    ) : null}
                  </ul>
                </div>
              </div>
              <div className="qi-reason">
                <strong>Root Cause</strong>
                <p>{result.rootCause}</p>
              </div>
            </section>

            <section className="qi-panel qi-reco">
              <h2 className="qi-title">Recommended Next Step</h2>
              <p className="qi-focus">
                Today&apos;s Focus{' '}
                <strong>{result.recommendation?.todaysFocus}</strong>
              </p>
              <p className="qi-muted">
                Estimated Time · {result.recommendation?.estimatedTime || 25} mins
              </p>
              <ul className="qi-why">
                {(result.recommendation?.why || []).map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
              <button
                type="button"
                className="qi-btn qi-btn-primary"
                onClick={() => navigate('/learn/personalized-learning')}
              >
                Go to Personalized Learning
              </button>
            </section>

            {(result.learningJourney || []).length ? (
              <section className="qi-panel">
                <h2 className="qi-title">Concept Path</h2>
                <ol className="qi-journey">
                  {(result.learningJourney || []).map((node, i) => (
                    <li
                      key={`${node.concept}-${i}`}
                      className={statusClass(node.status)}
                    >
                      <span className="qi-journey-glyph">
                        {statusGlyph(node.status)}
                      </span>
                      <span>{node.concept}</span>
                      {i < (result.learningJourney?.length || 0) - 1 ? (
                        <span className="qi-journey-arrow" aria-hidden="true">
                          ↓
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            <section className="qi-panel qi-changed">
              <h2 className="qi-title">
                {result.whatChanged?.title || 'Profile updated from this test'}
              </h2>
              <ul className="qi-changed-list">
                {(result.whatChanged?.changes || []).map((c) => (
                  <li key={c.label}>
                    <span className="qi-check">✓</span>
                    <div>
                      <strong>{c.label}</strong>
                      <p>{c.display || c.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="qi-btn qi-btn-primary"
                onClick={() => navigate('/learn/personalized-learning')}
              >
                View Personalized Learning
              </button>
              <button
                type="button"
                className="qi-btn qi-btn-ghost"
                onClick={exitToHub}
              >
                Back to Test
              </button>
            </section>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
