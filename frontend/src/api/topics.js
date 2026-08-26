import API_BASE_URL from './config';

/**
 * Live-class related / prerequisite topics API.
 * POST /api/topics/related → Vite strips /api → backend /topics/related
 */

/** Map UI subject labels to backend catalog keys. */
export function normalizeTopicsSubject(subject) {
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

/**
 * Seed topic when the UI only has a subject (no live-class topic yet).
 * Must be a name Gemini can reason about; catalog match is best-effort.
 */
export const DEFAULT_SEED_TOPICS = {
  Physics: 'Blocks on Smooth and Rough Surfaces',
  Chemistry: 'Endomembrane System (ER & Golgi Apparatus)',
  Maths: 'Endomembrane System (ER & Golgi Apparatus)',
  Mathematics: 'Endomembrane System (ER & Golgi Apparatus)',
  Biology: 'Endomembrane System (ER & Golgi Apparatus)',
};

export function defaultSeedTopic(subject) {
  const normalized = normalizeTopicsSubject(subject);
  return DEFAULT_SEED_TOPICS[normalized] || DEFAULT_SEED_TOPICS.Physics;
}

/** POST /api/topics/related */
export async function fetchRelatedTopics(subject, topic) {
  const topics = Array.isArray(topic)
    ? topic.map((t) => String(t).trim()).filter(Boolean)
    : [String(topic || '').trim()].filter(Boolean);

  if (!topics.length) {
    throw new Error('A topic is required to load related lessons');
  }

  const res = await fetch(`${API_BASE_URL}/topics/related`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      subject: normalizeTopicsSubject(subject),
      topic: topics,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    throw new Error(
      typeof detail === 'string' ? detail : 'Failed to load related topics',
    );
  }
  return data;
}

/**
 * Map API `related_topics[]` → LearningMap missions (with lesson for video/MCQ).
 */
export function mapRelatedTopicsToMissions(response) {
  const topics = [...(response?.related_topics ?? [])].sort((a, b) => {
    const ao = a?.topicOrder ?? 0;
    const bo = b?.topicOrder ?? 0;
    return ao - bo;
  });

  const requested = Array.isArray(response?.requested_topic)
    ? response.requested_topic[0]
    : response?.requested_topic;

  return topics.map((topic, index) => {
    const isFirst = index === 0;
    return {
      id: index + 1,
      title: topic.topicName || `Topic ${index + 1}`,
      subject: response?.subject || undefined,
      category: topic.chapterName || response?.subject || 'Topic',
      status: isFirst ? 'active' : 'locked',
      stars: 0,
      minutes: 12 + index * 3,
      xp: 100 + index * 40,
      coins: 10 + index * 5,
      reason: isFirst
        ? requested
          ? `Recommended path for ${requested}`
          : 'Start here on your related-topic path'
        : `Unlock by completing ${topics[index - 1]?.topicName || 'previous topic'}`,
      lesson: {
        topicId: topic.topicId,
        topicName: topic.topicName,
        topicOrder: topic.topicOrder,
        learningObjective: topic.learningObjective,
        keywords: topic.keywords || [],
        prerequisites: topic.prerequisites || [],
        video: topic.video || null,
        mcqs: topic.mcqs || [],
        chapterId: topic.chapterId,
        chapterName: topic.chapterName,
      },
    };
  });
}
