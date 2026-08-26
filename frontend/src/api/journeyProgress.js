import API_BASE_URL from './config';

export async function fetchJourneyProgress(studentId, subject) {
  const params = new URLSearchParams({ subject });
  const res = await fetch(
    `${API_BASE_URL}/journey-progress/${encodeURIComponent(studentId)}?${params}`,
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Failed to load journey progress',
    );
  }
  return data;
}

export async function completeJourneyTopic(studentId, { subject, topicId, stars }) {
  const res = await fetch(
    `${API_BASE_URL}/journey-progress/${encodeURIComponent(studentId)}/complete`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, topicId, stars }),
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Failed to save progress',
    );
  }
  return data;
}

/** Stable key for a mission node (prefer topicId from lesson API). */
export function missionProgressKey(mission) {
  const topicId = mission?.lesson?.topicId;
  if (topicId) return String(topicId);
  if (mission?.progressKey) return String(mission.progressKey);
  if (mission?.title) return `title:${String(mission.title).trim()}`;
  return null;
}

/**
 * Apply saved progress onto freshly mapped missions.
 * Completed topics → done; first incomplete → active; rest → locked.
 */
export function applyJourneyProgress(missions, progress) {
  const completed = new Set(progress?.completedTopicIds || []);
  const starsMap = progress?.starsByTopicId || {};

  if (!completed.size) return missions;

  let foundActive = false;

  return missions.map((m) => {
    const key = missionProgressKey(m);
    if (key && completed.has(key)) {
      return {
        ...m,
        status: 'done',
        stars: Number(starsMap[key] ?? m.stars ?? 0),
      };
    }
    if (!foundActive) {
      foundActive = true;
      return { ...m, status: 'active' };
    }
    return { ...m, status: 'locked' };
  });
}
