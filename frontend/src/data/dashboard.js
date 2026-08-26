/** Static dashboard props — swap to API later. */

/** @deprecated use liveClasses */
export const liveClass = {
  id: 'live-1',
  title: 'Cell: Structure and Function',
  topic: 'Introduction to Cells',
  teacher: 'Dr. Meera Sharma',
  startsInMinutes: 47,
  seats: '1.8K',
  rating: 4.9,
  prerequisite: 'Cell theory',
  prereqTemplate: 1,
};

/**
 * Live class carousel slides.
 * `prerequisite` will come from API later.
 * `prereqTemplate`: 1 | 2 | 3 — copy pattern for the tip line.
 */
export const liveClasses = [
  {
    id: 'live-1',
    topic: 'Introduction to Cells',
    teacher: 'Dr. Meera Sharma',
    startsInMinutes: 47,
    seats: '1.8K',
    rating: 4.9,
    prerequisite: 'Cell theory',
    prereqTemplate: 1,
  },
  {
    id: 'live-2',
    topic: 'Projectile Motion',
    teacher: 'Prof. Arjun Mehta',
    startsInMinutes: 95,
    seats: '2.1K',
    rating: 4.8,
    prerequisite: 'Vectors',
    prereqTemplate: 2,
  },
  {
    id: 'live-3',
    topic: 'Chemical Bonding',
    teacher: 'Dr. Kavya Iyer',
    startsInMinutes: 140,
    seats: '1.4K',
    rating: 4.9,
    prerequisite: 'Atomic Structure',
    prereqTemplate: 3,
  },
];

export function livePrereqMessage(cls) {
  const prereq = cls?.prerequisite || 'the prerequisite';
  switch (cls?.prereqTemplate) {
    case 2:
      return `Complete the prerequisite ${prereq} concepts for a smoother learning experience.`;
    case 3:
      return `Finish these ${prereq} concepts and walk into class fully prepared.`;
    case 1:
    default:
      return `Spend a few minutes on ${prereq} before joining the live class.`;
  }
}

export const weeklyGoals = {
  done: 8,
  total: 10,
};

export const dailyTargets = [
  { id: 't1', label: 'Watch lecture', done: false },
  { id: 't2', label: 'Solve 15 MCQs', done: false },
  { id: 't3', label: 'Revise weak concept', done: true },
];

export const aiMentor = {
  weakConcept: 'Selective permeability',
  minutes: 12,
  tip: 'You miss membrane transport questions under time pressure. A short revise will lift readiness.',
};

export const readiness = {
  percent: 78,
  needRevise: ['Cell theory', 'Microscopy basics'],
  unlocks: 'Structural Components — Part 1',
};
