import API_BASE_URL from './config';

/**
 * Map backend roadmap / subject-plan document → LearningMap mission nodes.
 * Uses lesson payloads (video + MCQs) from physics/chemistry/maths/biology.json.
 */
export function mapRoadmapToMissions(roadmapDoc, { focusTopicId, focusTopic } = {}) {
  const steps = roadmapDoc?.topics ?? roadmapDoc?.roadmap ?? [];
  const next = roadmapDoc?.nextBestLearningAction;
  const focusId = focusTopicId || next?.topicId || null;
  const focusName = String(focusTopic || next?.concept || '')
    .trim()
    .toLowerCase();

  let activeAssigned = false;

  return steps.map((step, index) => {
    const statusRaw = String(step.status || '').toLowerCase();
    let status = 'locked';
    if (statusRaw === 'completed' || statusRaw === 'done' || statusRaw === 'conquered') {
      status = 'done';
    } else if (
      !activeAssigned &&
      (statusRaw === 'pending' ||
        statusRaw === 'active' ||
        statusRaw === 'in_progress' ||
        step.dayLabel === 'Today' ||
        (focusId && step.topicId === focusId) ||
        (focusName &&
          (String(step.topic || '').toLowerCase() === focusName ||
            String(step.chapter || '').toLowerCase().includes(focusName))))
    ) {
      status = 'active';
      activeAssigned = true;
    } else if (index === 0 && !activeAssigned && statusRaw !== 'completed') {
      // fallback first incomplete
      status = 'active';
      activeAssigned = true;
    }

    const minutes = step.estimatedTime ?? next?.estimatedTime ?? 25;
    let reason = step.unlockCondition || step.dayLabel || step.priority || 'On your learning path';
    if (status === 'active' && next?.reason) {
      reason = next.reason;
    }

    const lesson = step.lesson || null;
    const title =
      step.topic ||
      lesson?.topicName ||
      step.chapterName ||
      step.chapter ||
      `Topic ${index + 1}`;

    return {
      id: step.step ?? index + 1,
      title: step.chapter || `Chapter ${index + 1}`,
      subject: step.subject || roadmapDoc?.subject || undefined,
      category: step.category || step.subject || 'Topic',
      status,
      stars: status === 'done' ? 3 : status === 'active' ? 1 : 0,
      minutes,
      xp: 100 + index * 40,
      coins: 10 + index * 5,
      reason,
      topicId: step.topicId,
      resources: step.resources || null,
      lesson: lesson
        ? {
            topicId: lesson.topicId || step.topicId,
            topicName: lesson.topicName || step.topic || title,
            topicOrder: lesson.topicOrder ?? step.step ?? index + 1,
            learningObjective: lesson.learningObjective,
            keywords: lesson.keywords || [],
            prerequisites: lesson.prerequisites || [],
            video: lesson.video || null,
            mcqs: lesson.mcqs || [],
            chapterId: lesson.chapterId || step.chapterId,
            chapterName: lesson.chapterName || step.chapterName,
            subject: lesson.subject || step.subject,
          }
        : null,
      progressKey: `chapter:${String(step.chapter || index + 1).trim()}`,
    };
  });
}

/** Group roadmap steps by subject (API `subject` field). */
export function groupRoadmapBySubject(steps = []) {
  const order = [];
  const map = new Map();

  for (const step of steps) {
    const subject = String(step?.subject || 'General').trim() || 'General';
    if (!map.has(subject)) {
      map.set(subject, []);
      order.push(subject);
    }
    map.get(subject).push(step);
  }

  return order.map((subject) => ({
    subject,
    steps: map.get(subject) || [],
  }));
}

export async function fetchStudentRoadmap(studentId) {
  const res = await fetch(`${API_BASE_URL}/roadmap/${encodeURIComponent(studentId)}/plan`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    throw new Error(typeof detail === 'string' ? detail : 'Failed to load roadmap');
  }
  return data;
}

/** GET /roadmap/{studentId}/plan?subject=Physics */
export async function fetchSubjectPlan(studentId, subject) {
  const params = new URLSearchParams({ subject });
  const res = await fetch(
    `${API_BASE_URL}/roadmap/${encodeURIComponent(studentId)}/plan?${params.toString()}`,
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    throw new Error(typeof detail === 'string' ? detail : 'Failed to load subject plan');
  }
  return data;
}

/** POST /roadmap/{studentId}/complete-chapter — unlock next locked roadmap step */
export async function completeRoadmapChapter(studentId, { subject, chapter } = {}) {
  const res = await fetch(
    `${API_BASE_URL}/roadmap/${encodeURIComponent(studentId)}/complete-chapter`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subject,
        ...(chapter ? { chapter } : {}),
      }),
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    throw new Error(typeof detail === 'string' ? detail : 'Failed to unlock next chapter');
  }
  return data;
}
