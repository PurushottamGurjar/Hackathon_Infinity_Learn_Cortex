import { getStoredCourse, getStoredTargetExam, loadUser } from '../api/auth';

/**
 * Resolve exam stream from localStorage / auth user.
 * JEE Main/Advanced → JEE, NEET → NEET.
 */
export function resolveGoalStream(source) {
  const raw =
    source ||
    getStoredCourse() ||
    getStoredTargetExam() ||
    loadUser()?.course ||
    loadUser()?.stream ||
    loadUser()?.targetExam ||
    'JEE';
  const key = String(raw).trim().toUpperCase();
  if (key.includes('NEET')) return 'NEET';
  if (key.includes('JEE')) return 'JEE';
  if (key === 'NEET') return 'NEET';
  return 'JEE';
}

/** Allowed subject display names for a goal/stream. */
export function subjectNamesForGoal(source) {
  const stream = resolveGoalStream(source);
  if (stream === 'NEET') {
    return ['Physics', 'Chemistry', 'Biology'];
  }
  // JEE Main / Advanced
  return ['Physics', 'Chemistry', 'Mathematics'];
}

/** Filter a subject catalog (objects with `.name`) by signup goal. */
export function filterSubjectsByGoal(subjects, source) {
  const allowed = new Set(
    subjectNamesForGoal(source).map((n) => n.toLowerCase()),
  );
  return (subjects || []).filter((s) => {
    const name = String(s?.name || s?.id || '').toLowerCase();
    if (allowed.has(name)) return true;
    if ((name === 'maths' || name === 'math') && allowed.has('mathematics')) {
      return true;
    }
    if (name === 'bio' && allowed.has('biology')) return true;
    return false;
  });
}
