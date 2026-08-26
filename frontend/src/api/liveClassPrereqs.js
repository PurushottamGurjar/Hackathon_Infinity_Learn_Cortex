import {
  filterWeakConcepts,
  weakConceptLabel,
} from './learning';
import {
  fetchRelatedTopics,
  mapRelatedTopicsToMissions,
  normalizeTopicsSubject,
} from './topics';

/** Normalize API live-class → modal / carousel slide shape. */
export function mapLiveClassToSlide(cls, index = 0) {
  if (!cls) return null;

  const topic =
    cls.topic || cls.topicName || cls.chapterName || 'Live class';
  const teacher = cls.teacher || cls.teacherName || 'Teacher';

  return {
    ...cls,
    id: cls.id || cls.classId || `live-${index}`,
    classId: cls.classId || cls.id,
    topic,
    teacher,
    scheduledAt: cls.scheduledAt,
    durationMinutes: cls.durationMinutes,
    seats: cls.seats ?? null,
    rating: cls.rating ?? null,
    prerequisite:
      cls.prerequisite || cls.chapterName || cls.subject || 'the prerequisite',
    chapterName: cls.chapterName || null,
    subject: cls.subject,
    status: cls.status,
    zoomLink: cls.zoomLink,
    imageUrl: cls.imageUrl,
    startsInMinutes: cls.startsInMinutes,
  };
}

export function mapLiveClassesToSlides(classes) {
  return (classes || []).map((cls, index) => mapLiveClassToSlide(cls, index));
}

export function weakTopicNames(weakTopics) {
  const names = [];
  const seen = new Set();
  for (const doc of weakTopics || []) {
    const label = weakConceptLabel(doc);
    const key = String(label).trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    names.push(label);
  }
  return names;
}

export function resolveWeakTopicsForClass(cls, masteryDocs) {
  const filtered = filterWeakConcepts(masteryDocs, {
    subject: cls?.subject,
    chapter: cls?.chapterName || cls?.prerequisite,
  });
  if (filtered.length) return filtered;
  return filterWeakConcepts(masteryDocs);
}

/**
 * Weak topics that specifically relate to this live class (no global fallback).
 * Used to decide whether "Complete the Prerequisites" should appear.
 */
export function resolveClassSpecificWeakTopics(cls, masteryDocs) {
  const byChapter = filterWeakConcepts(masteryDocs, {
    subject: cls?.subject,
    chapter: cls?.chapterName || cls?.prerequisite || cls?.topic || cls?.topicName,
  });
  if (byChapter.length) return byChapter;

  const bySubject = filterWeakConcepts(masteryDocs, {
    subject: cls?.subject,
  });
  // Only treat as class prereqs when subject filter actually matched
  const subjectKey = String(cls?.subject || '')
    .trim()
    .toLowerCase();
  if (!subjectKey) return [];
  return bySubject.filter((doc) => {
    const s = String(doc?.subject || '')
      .trim()
      .toLowerCase();
    return s && (s === subjectKey || s.includes(subjectKey) || subjectKey.includes(s));
  });
}

/** Labels for card/modal prerequisite hint. */
export function listWeakTopicsForClass(cls, masteryDocs, limit = 6) {
  const names = weakTopicNames(resolveWeakTopicsForClass(cls, masteryDocs));
  return names.slice(0, Math.max(1, limit));
}

/**
 * Weak topics → /topics/related → personalized learning missions navigation.
 */
export async function startLiveClassPrerequisites({
  cls,
  masteryDocs,
  navigate,
}) {
  const slide = mapLiveClassToSlide(cls);
  const subject = normalizeTopicsSubject(slide?.subject || 'Physics');
  const weakTopics = resolveWeakTopicsForClass(slide, masteryDocs);
  const topics = weakTopicNames(weakTopics);
  const seedTopics = topics.length
    ? topics
    : [String(slide?.topic || '').trim()].filter(Boolean);

  if (!seedTopics.length) {
    throw new Error('No weak topics available to load prerequisites.');
  }

  const related = await fetchRelatedTopics(subject, seedTopics);
  const missions = mapRelatedTopicsToMissions(related);
  if (!missions.length) {
    throw new Error('No related prerequisite topics found');
  }

  navigate(
    `/learn/personalized-learning?subject=${encodeURIComponent(subject)}`,
    {
      state: {
        livePrerequisites: true,
        selfLearn: true,
        subject,
        chapterName: slide?.chapterName || slide?.topic || 'Prerequisites',
        liveClassTopic: slide?.topic,
        requestedTopics: seedTopics,
        missions,
      },
    },
  );

  return { subject, seedTopics, missions };
}
