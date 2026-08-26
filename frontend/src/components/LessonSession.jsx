import { useEffect, useRef, useState } from 'react';
import LessonPlayer from './LessonPlayer';
import LessonQuiz from './LessonQuiz';
import { starsFromQuiz } from '../data/missions';
import { submitLearningEvent } from '../api/learning';
import {
  getDefaultSubjectVideoUrl,
  resolveLessonVideoUrl,
} from '../utils/youtube';

/**
 * Full-screen lesson: video → MCQs → complete banner → onComplete(stars).
 * After quiz, posts /students/{id}/learning-event then shows stars.
 */
export default function LessonSession({
  mission,
  realmName,
  studentId,
  subject,
  onComplete,
  onClose,
  /** Fill parent stage (keeps app sidebar visible) instead of viewport overlay */
  inStage = false,
}) {
  const lesson = mission?.lesson;
  const [phase, setPhase] = useState('video');
  const [stars, setStars] = useState(0);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [submitting, setSubmitting] = useState(false);
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const onCloseRef = useRef(onClose);
  onCompleteRef.current = onComplete;
  onCloseRef.current = onClose;

  useEffect(() => {
    if (phase !== 'complete') return;
    const t = setTimeout(() => {
      if (doneRef.current) return;
      doneRef.current = true;
      onCompleteRef.current?.(stars);
    }, 1600);
    return () => clearTimeout(t);
  }, [phase, stars]);

  useEffect(() => {
    function onKey(e) {
      if (e.key !== 'Escape') return;
      if (phase === 'complete' || submitting) return;
      onCloseRef.current?.();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, submitting]);

  if (!lesson) return null;

  function goQuiz() {
    setPhase('quiz');
  }

  async function handleQuizDone({ correct, total, results }) {
    const earned = starsFromQuiz(correct, total);
    setScore({ correct, total });
    setStars(earned);
    setSubmitting(true);

    const topicName = lesson.topicName || mission.title;
    const eventSubject = subject || mission.subject || lesson.subject || 'Physics';
    const questionFlags =
      Array.isArray(results) && results.length
        ? results.map((ok) => ({ correct: Boolean(ok) }))
        : Array.from({ length: total }, (_, i) => ({ correct: i < correct }));

    if (studentId && questionFlags.length) {
      try {
        await submitLearningEvent(studentId, {
          subject: eventSubject,
          topic: topicName,
          subTopic: lesson.chapterName || undefined,
          questions: questionFlags,
          attemptedAt: new Date().toISOString(),
        });
      } catch (err) {
        console.warn('learning-event failed:', err?.message || err);
      }
    }

    setSubmitting(false);
    setPhase('complete');
  }

  function handleClose() {
    if (phase === 'complete' || doneRef.current || submitting) return;
    onCloseRef.current?.();
  }

  function handleBackdropClick(e) {
    if (e.target !== e.currentTarget) return;
    handleClose();
  }

  const title = lesson.topicName || mission.title;
  const video = lesson.video;
  const lessonSubject = subject || mission.subject || lesson.subject || 'Physics';
  const fallbackVideoUrl = getDefaultSubjectVideoUrl(lessonSubject);
  const videoUrl = resolveLessonVideoUrl(video?.url, lessonSubject);
  const canClose = phase !== 'complete' && !submitting;

  return (
    <div
      className={`lesson-session${inStage ? ' is-stage' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={handleBackdropClick}
    >
      <div className="lesson-session-card" onClick={(e) => e.stopPropagation()}>
        <header className="lesson-session-header">
          <div className="lesson-session-heading">
            <p className="lesson-session-eyebrow">
              {realmName || lesson.chapterName || 'Lesson'}
            </p>
            <h2 className="lesson-session-title">{title}</h2>
            {phase === 'video' && video?.title ? (
              <p className="lesson-session-sub">
                {video.channel ? `${video.channel} · ` : ''}
                {video.title}
              </p>
            ) : null}
            {phase === 'quiz' ? (
              <p className="lesson-session-sub">{lesson.learningObjective}</p>
            ) : null}
          </div>
          {canClose ? (
            <button
              type="button"
              className="lesson-session-close"
              aria-label="Close lesson"
              title="Close"
              onClick={handleClose}
            >
              ×
            </button>
          ) : null}
        </header>

        <div className="lesson-session-body">
          {phase === 'video' ? (
            <>
              <LessonPlayer
                videoUrl={videoUrl}
                fallbackUrl={fallbackVideoUrl}
                title={video?.title || title}
                onEnded={goQuiz}
              />
              <div className="lesson-session-actions" />
            </>
          ) : null}

          {phase === 'quiz' ? (
            submitting ? (
              <div className="lesson-complete">
                <p className="lesson-complete-label">Saving your attempt…</p>
              </div>
            ) : (
              <LessonQuiz mcqs={lesson.mcqs} onComplete={handleQuizDone} />
            )
          ) : null}

          {phase === 'complete' ? (
            <div className="lesson-complete">
              <p className="lesson-complete-label">Chapter complete</p>
              <div className="lesson-complete-stars" aria-label={`${stars} stars`}>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`lesson-complete-star ${i < stars ? 'filled' : ''}`}
                  />
                ))}
              </div>
              <h3 className="lesson-complete-title">
                {stars} star{stars === 1 ? '' : 's'}
              </h3>
              <p className="lesson-complete-sub">
                {score.correct}/{score.total} correct · heading to the next chapter
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
