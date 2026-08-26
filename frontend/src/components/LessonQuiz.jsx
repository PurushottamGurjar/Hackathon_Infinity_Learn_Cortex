import { useRef, useState } from 'react';
import MathText from './quiz/MathText';

function normalizeAnswer(value) {
  return String(value ?? '').trim();
}

function isAnswerCorrect(selected, correctAnswer, options = []) {
  const pick = normalizeAnswer(selected);
  const correct = normalizeAnswer(correctAnswer);
  if (pick && correct && pick === correct) return true;

  // Support correctAnswer stored as 0-based / 1-based option index
  const asNum = Number(correctAnswer);
  if (Number.isInteger(asNum) && options.length) {
    if (asNum >= 0 && asNum < options.length) {
      return pick === normalizeAnswer(options[asNum]);
    }
    if (asNum >= 1 && asNum <= options.length) {
      return pick === normalizeAnswer(options[asNum - 1]);
    }
  }
  return false;
}

/**
 * One-at-a-time MCQ quiz. Green = correct, red = wrong + solution.
 * Calls onComplete({ correct, total, results }) when finished.
 */
export default function LessonQuiz({ mcqs, onComplete }) {
  const questions = Array.isArray(mcqs) ? mcqs.slice(0, 3) : [];
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const resultsRef = useRef([]);

  if (!questions.length) {
    return (
      <div className="lesson-quiz">
        <p>No questions for this topic.</p>
        <button
          type="button"
          className="lesson-btn lesson-btn-primary"
          onClick={() => onComplete({ correct: 0, total: 0, results: [] })}
        >
          Continue
        </button>
      </div>
    );
  }

  const q = questions[index];
  const locked = selected != null;
  const isLast = index >= questions.length - 1;
  const isCorrect = isAnswerCorrect(selected, q.correctAnswer, q.options);

  function pick(option) {
    if (locked) return;
    setSelected(option);
    const ok = isAnswerCorrect(option, q.correctAnswer, q.options);
    resultsRef.current[index] = ok;
  }

  function handleContinue() {
    if (!locked) return;
    if (!isLast) {
      setSelected(null);
      setIndex((i) => i + 1);
      return;
    }
    const results = questions.map((_, i) => Boolean(resultsRef.current[i]));
    const correct = results.filter(Boolean).length;
    onComplete({ correct, total: questions.length, results });
  }

  return (
    <div className="lesson-quiz">
      <div className="lesson-quiz-progress">
        Question {index + 1} of {questions.length}
      </div>
      <h3 className="lesson-quiz-question">
        <MathText text={q.question} />
      </h3>
      <ul className="lesson-quiz-options">
        {q.options.map((opt) => {
          let cls = 'lesson-quiz-option';
          if (locked) {
            if (isAnswerCorrect(opt, q.correctAnswer, q.options)) cls += ' is-correct';
            else if (normalizeAnswer(opt) === normalizeAnswer(selected)) cls += ' is-wrong';
            else cls += ' is-muted';
          }
          return (
            <li key={opt}>
              <button
                type="button"
                className={cls}
                disabled={locked}
                onClick={() => pick(opt)}
              >
                <MathText text={opt} />
              </button>
            </li>
          );
        })}
      </ul>
      {locked && q.solution ? (
        <p className={`lesson-quiz-solution ${isCorrect ? 'ok' : 'bad'}`}>
          {isCorrect ? 'Correct! ' : 'Not quite. '}
          <MathText text={q.solution} />
        </p>
      ) : null}
      {locked ? (
        <button
          type="button"
          className="lesson-btn lesson-btn-primary"
          onClick={handleContinue}
        >
          {isLast ? 'See results' : 'Next question'}
        </button>
      ) : null}
    </div>
  );
}
