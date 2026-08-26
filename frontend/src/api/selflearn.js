import API_BASE_URL from './config';

/**
 * Self-learn subject catalog API.
 * POST /api/selflearn/get-subject-data → backend /selflearn/get-subject-data
 */

export function normalizeSelfLearnSubject(subject) {
  const key = String(subject || '')
    .trim()
    .toLowerCase();
  if (key === 'math' || key === 'maths' || key === 'mathematics' || key.includes('math')) {
    return 'Maths';
  }
  if (key === 'chem' || key === 'chemistry' || key.includes('chem')) {
    return 'Chemistry';
  }
  if (key === 'phys' || key === 'physics' || key.includes('physic')) {
    return 'Physics';
  }
  if (key === 'bio' || key === 'biology' || key.includes('bio')) {
    return 'Biology';
  }
  return String(subject || '').trim() || 'Physics';
}

export async function fetchSubjectData(subject, topic) {
  const body = { subject: normalizeSelfLearnSubject(subject) };
  if (topic != null) body.topic = topic;

  const res = await fetch(`${API_BASE_URL}/selflearn/get-subject-data`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    throw new Error(
      typeof detail === 'string' ? detail : 'Failed to load subject data',
    );
  }
  return data;
}

/** Pull chapters array from get-subject-data response. */
export function extractChapters(payload, subject) {
  const subjects = payload?.subjects;
  if (Array.isArray(subjects) && subjects.length) {
    const key = normalizeSelfLearnSubject(subject).toLowerCase();
    const match =
      subjects.find((block) => {
        const id = String(block?.subjectId || '').toLowerCase();
        const name = String(block?.subjectName || '').toLowerCase();
        return id === key || name === key || name.includes(key) || key.includes(id);
      }) || subjects[0];
    return {
      subjectId: match?.subjectId || key,
      subjectName: match?.subjectName || normalizeSelfLearnSubject(subject),
      chapters: Array.isArray(match?.chapters) ? match.chapters : [],
    };
  }
  return {
    subjectId: subject,
    subjectName: normalizeSelfLearnSubject(subject),
    chapters: Array.isArray(payload?.chapters) ? payload.chapters : [],
  };
}

/** Map a single topic (+ chapter) → LessonSession mission. */
export function mapTopicToMission(topic, chapter, subject, index = 0) {
  return {
    id: topic?.topicId || index + 1,
    title: topic?.topicName || `Topic ${index + 1}`,
    subject: subject || undefined,
    category: chapter?.chapterName || subject || 'Topic',
    status: 'active',
    stars: 0,
    minutes: 12 + index * 3,
    xp: 100 + index * 40,
    coins: 10 + index * 5,
    reason: `Watch ${topic?.topicName || 'this topic'}`,
    lesson: {
      topicId: topic?.topicId,
      topicName: topic?.topicName,
      topicOrder: topic?.topicOrder,
      learningObjective: topic?.learningObjective,
      keywords: topic?.keywords || [],
      prerequisites: topic?.prerequisites || [],
      video: topic?.video || null,
      mcqs: topic?.mcqs || [],
      chapterId: chapter?.chapterId,
      chapterName: chapter?.chapterName,
    },
  };
}

/** Map a chapter's topics → LearningMap missions (Personalized Learning nodes). */
export function mapChapterTopicsToMissions(chapter, subject) {
  const topics = [...(chapter?.topics || [])].sort(
    (a, b) => (a?.topicOrder ?? 0) - (b?.topicOrder ?? 0),
  );

  return topics.map((topic, index) => {
    const mission = mapTopicToMission(topic, chapter, subject, index);
    const isFirst = index === 0;
    mission.id = index + 1;
    mission.status = isFirst ? 'active' : 'locked';
    mission.reason = isFirst
      ? `Start ${chapter?.chapterName || 'this chapter'}`
      : `Unlock by completing ${topics[index - 1]?.topicName || 'previous topic'}`;
    return mission;
  });
}
