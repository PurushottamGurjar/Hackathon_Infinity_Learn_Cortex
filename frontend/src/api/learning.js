import API_BASE_URL from './config';

/**
 * POST /api/students/{studentId}/learning-event
 * Store quiz attempt + refresh mastery / KG next action.
 */
export async function submitLearningEvent(studentId, payload) {
  const res = await fetch(
    `${API_BASE_URL}/students/${encodeURIComponent(studentId)}/learning-event`,
    {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    throw new Error(
      typeof detail === 'string' ? detail : 'Failed to submit learning event',
    );
  }
  return data;
}

/**
 * GET /api/students/{studentId}/concept-mastery
 * Returns mastery docs with classification Strong | Average | Weak.
 */
export async function fetchConceptMastery(studentId) {
  const res = await fetch(
    `${API_BASE_URL}/students/${encodeURIComponent(studentId)}/concept-mastery`,
    { headers: { accept: 'application/json' } },
  );
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data?.detail;
    throw new Error(
      typeof detail === 'string' ? detail : 'Failed to load concept mastery',
    );
  }
  return Array.isArray(data) ? data : [];
}

function norm(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function isWeakClassification(classification) {
  return norm(classification) === 'weak';
}

/**
 * Weak concepts only, optionally filtered by subject then chapter.
 * Chapter match looks at concept / topic / subTopic.
 */
export function filterWeakConcepts(docs, { subject, chapter } = {}) {
  let weak = (docs || []).filter((doc) =>
    isWeakClassification(doc?.classification),
  );

  if (subject) {
    const subjectKey = norm(subject);
    const bySubject = weak.filter((doc) => {
      const s = norm(doc?.subject);
      return (
        s && (s === subjectKey || s.includes(subjectKey) || subjectKey.includes(s))
      );
    });
    if (bySubject.length) weak = bySubject;
  }

  if (chapter) {
    const chapterKey = norm(chapter);
    const byChapter = weak.filter((doc) => {
      const concept = norm(doc?.concept);
      const topic = norm(doc?.topic);
      const subTopic = norm(doc?.subTopic);
      return (
        (concept &&
          (concept === chapterKey ||
            concept.includes(chapterKey) ||
            chapterKey.includes(concept))) ||
        (topic &&
          (topic === chapterKey ||
            topic.includes(chapterKey) ||
            chapterKey.includes(topic))) ||
        (subTopic &&
          (subTopic === chapterKey ||
            subTopic.includes(chapterKey) ||
            chapterKey.includes(subTopic)))
      );
    });
    // Prefer chapter matches when present; otherwise keep subject-level weak list
    if (byChapter.length) weak = byChapter;
  }

  return weak;
}

export function weakConceptLabel(doc) {
  return doc?.topic || doc?.concept || doc?.subTopic || 'Weak concept';
}
