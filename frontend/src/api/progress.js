import API_BASE_URL from './config';

/** Fallback chart payload when API is offline (shape matches /students/{id}/progress). */
export const FALLBACK_PROGRESS = {
  studentId: 'STU001',
  studentName: 'Rahul Sharma',
  period: 'day',
  summary: {
    overallAccuracy: 55.55,
    confidence: 53.33,
    retention: 90,
    totalQuestions: 7,
    correctAnswers: 3,
    incorrectAnswers: 4,
    learningVelocity: 'Stable',
    weakConcepts: 2,
    strongConcepts: 2,
  },
  availableCharts: [
    'accuracyTrend',
    'masteryProgress',
    'questionsAttempted',
    'correctVsIncorrect',
    'learningActivity',
    'masteryByConcept',
    'classificationBreakdown',
    'subjectAccuracy',
  ],
  charts: {
    accuracyTrend: {
      type: 'line',
      title: 'Accuracy Progress',
      description: 'Average quiz accuracy over time',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [{ label: 'Accuracy %', data: [42, 48, 45, 52, 50, 56, 55.55] }],
    },
    masteryProgress: {
      type: 'line',
      title: 'Cumulative Mastery',
      description: 'How overall mastery is evolving',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [{ label: 'Running mastery %', data: [20, 28, 35, 40, 48, 52, 55.55] }],
    },
    questionsAttempted: {
      type: 'bar',
      title: 'Questions Attempted',
      description: 'Total questions practiced',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [{ label: 'Questions', data: [2, 4, 1, 5, 3, 0, 7] }],
    },
    correctVsIncorrect: {
      type: 'stackedBar',
      title: 'Correct vs Incorrect',
      description: 'Outcome mix for practiced questions',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [
        { label: 'Correct', data: [1, 3, 1, 3, 2, 0, 3] },
        { label: 'Incorrect', data: [1, 1, 0, 2, 1, 0, 4] },
      ],
    },
    learningActivity: {
      type: 'bar',
      title: 'Learning Sessions',
      description: 'Number of learning events',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [{ label: 'Sessions', data: [1, 2, 1, 2, 1, 0, 3] }],
    },
    masteryByConcept: {
      type: 'bar',
      title: 'Concept Mastery',
      description: 'Current mastery for each concept',
      labels: ['Unit Vector', 'Vector Addition', 'Vector Resolution', 'Dot Product'],
      datasets: [
        {
          label: 'Mastery %',
          data: [100, 0, 13.33, 100],
          backgroundColor: ['#22c55e', '#ef4444', '#ef4444', '#22c55e'],
        },
      ],
    },
    classificationBreakdown: {
      type: 'doughnut',
      title: 'Concept Classification',
      description: 'Strong, Average, or Weak concepts',
      labels: ['Strong', 'Average', 'Weak'],
      datasets: [{ label: 'Concepts', data: [2, 0, 2] }],
    },
    subjectAccuracy: {
      type: 'bar',
      title: 'Subject Accuracy',
      description: 'Average accuracy by subject',
      labels: ['Physics'],
      datasets: [{ label: 'Accuracy %', data: [55.55] }],
    },
  },
};

/**
 * GET /students/{studentId}/progress?period=day|week|month
 * Proxied via Vite as /api/students/...
 */
export async function fetchStudentProgress(studentId, period = 'week') {
  const params = new URLSearchParams({ period });
  const res = await fetch(
    `${API_BASE_URL}/students/${encodeURIComponent(studentId)}/progress?${params.toString()}`,
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    throw new Error(
      typeof detail === 'string' ? detail : 'Failed to load progress',
    );
  }
  return data;
}
