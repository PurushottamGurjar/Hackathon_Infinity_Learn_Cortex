import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import LearnAvatarMenu from '../components/LearnAvatarMenu';
import LessonSession from '../components/LessonSession';
import { useAuth } from '../auth/AuthContext';
import {
  extractChapters,
  fetchSubjectData,
  mapChapterTopicsToMissions,
  mapTopicToMission,
  normalizeSelfLearnSubject,
} from '../api/selflearn';
import { fetchJourneyProgress } from '../api/journeyProgress';

const INITIAL_VISIBLE = 4;

function SubjectArt({ subject }) {
  const tone = String(subject || '').toLowerCase();
  if (tone.includes('chem')) {
    return (
      <svg className="sc-art" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="78" cy="42" r="22" fill="rgba(255,255,255,0.22)" />
        <circle cx="78" cy="42" r="8" fill="rgba(255,255,255,0.55)" />
        <path
          d="M38 28V58L22 92c-2 4 1 10 6 10h36c5 0 8-6 6-10L54 58V28"
          fill="none"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M34 28h24" stroke="rgba(255,255,255,0.85)" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }
  if (tone.includes('bio')) {
    return (
      <svg className="sc-art" viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="60" rx="28" ry="40" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="4" />
        <circle cx="60" cy="60" r="10" fill="rgba(255,255,255,0.55)" />
        <path d="M60 20v80M32 60h56" stroke="rgba(255,255,255,0.45)" strokeWidth="3" />
      </svg>
    );
  }
  if (tone.includes('math')) {
    return (
      <svg className="sc-art" viewBox="0 0 120 120" aria-hidden="true">
        <path
          d="M30 90L55 30h10L90 90"
          fill="none"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M40 68h40" stroke="rgba(255,255,255,0.85)" strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="sc-art" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="18" fill="rgba(255,255,255,0.2)" stroke="rgba(255,255,255,0.85)" strokeWidth="3" />
      <ellipse cx="60" cy="60" rx="38" ry="16" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="3" transform="rotate(30 60 60)" />
      <ellipse cx="60" cy="60" rx="38" ry="16" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="3" transform="rotate(-30 60 60)" />
      <circle cx="60" cy="60" r="5" fill="#fff" />
    </svg>
  );
}

function ChevronIcon({ direction = 'down', size = 22 }) {
  const isUp = direction === 'up';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={isUp ? 'M6 14.5L12 8.5L18 14.5' : 'M6 9.5L12 15.5L18 9.5'}
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function topicDurationLabel(index) {
  const totalSecs = 90 + index * 43;
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  if (mins <= 0) return `${secs} secs`;
  return `${mins} min${mins === 1 ? '' : 's'} ${String(secs).padStart(2, '0')} secs`;
}

function chapterMetaLabel(chapter) {
  const topics = Array.isArray(chapter?.topics) ? chapter.topics : [];
  const videoCount = topics.filter((t) => t?.video).length || topics.length;
  const exerciseCount = topics.reduce(
    (sum, t) => sum + (Array.isArray(t?.mcqs) && t.mcqs.length ? 1 : 0),
    0,
  );
  const totalMins = topics.reduce((sum, _, i) => sum + (2 + (i % 4)), 0);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const timeLabel =
    hrs > 0
      ? `${hrs} hr${hrs === 1 ? '' : 's'} ${mins} mins`
      : `${mins} mins`;

  const parts = [
    `${videoCount} video${videoCount === 1 ? '' : 's'}`,
  ];
  if (exerciseCount > 0) {
    parts.push(`${exerciseCount} exercise${exerciseCount === 1 ? '' : 's'}`);
  }
  parts.push(timeLabel);
  return parts.join(', ');
}

function topicDisplayTitle(topic) {
  return String(topic?.topicName || 'Topic').replace(/\.mp4$/i, '');
}

function topicCompletionId(topic) {
  return String(topic?.topicId || topic?.topicName || '').trim();
}

function TopicCheckIcon() {
  return (
    <svg className="sc-topic-check" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" fill="#22c55e" />
      <path
        d="M5.8 10.2l2.6 2.6 5.8-5.8"
        fill="none"
        stroke="#fff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Self-learn chapter list — screenshot-style All Chapters screen.
 */
export default function SubjectChaptersPage() {
  const { subjectSlug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const subjectLabel = normalizeSelfLearnSubject(subjectSlug);

  const [catalog, setCatalog] = useState(null);
  const [loadState, setLoadState] = useState('loading');
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [learningMode, setLearningMode] = useState('personalized');
  const [openChapterId, setOpenChapterId] = useState(null);
  const [activeLesson, setActiveLesson] = useState(null);
  const [completedTopicIds, setCompletedTopicIds] = useState(() => new Set());

  useEffect(() => {
    let cancelled = false;
    setLoadState('loading');
    setError('');
    setExpanded(false);
    setOpenChapterId(null);
    setActiveLesson(null);
    setCompletedTopicIds(new Set());

    (async () => {
      try {
        const data = await fetchSubjectData(subjectLabel);
        if (cancelled) return;
        const nextCatalog = extractChapters(data, subjectLabel);
        setCatalog(nextCatalog);
        setLoadState('ready');

        const studentId = user?.studentId;
        if (!studentId) return;
        try {
          const progress = await fetchJourneyProgress(
            studentId,
            nextCatalog.subjectName || subjectLabel,
          );
          if (cancelled) return;
          const ids = progress?.completedTopicIds || [];
          if (ids.length) setCompletedTopicIds(new Set(ids.map(String)));
        } catch {
          // Progress is optional; chapter list still works without it.
        }
      } catch (err) {
        if (cancelled) return;
        setCatalog(null);
        setError(err?.message || 'Failed to load chapters');
        setLoadState('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [subjectLabel, user?.studentId]);

  useEffect(() => {
    setOpenChapterId(null);
    setActiveLesson(null);
  }, [learningMode]);

  const chapters = catalog?.chapters || [];
  const visibleChapters = useMemo(
    () => (expanded ? chapters : chapters.slice(0, INITIAL_VISIBLE)),
    [chapters, expanded],
  );

  const isStandard = learningMode === 'standard';

  const totalTopicCount = useMemo(
    () =>
      chapters.reduce(
        (sum, chapter) =>
          sum + (Array.isArray(chapter?.topics) ? chapter.topics.length : 0),
        0,
      ),
    [chapters],
  );

  const subjectProgressPct = useMemo(() => {
    if (!totalTopicCount) return 0;
    let done = 0;
    for (const chapter of chapters) {
      for (const topic of chapter?.topics || []) {
        if (completedTopicIds.has(topicCompletionId(topic))) done += 1;
      }
    }
    return Math.round((done / totalTopicCount) * 100);
  }, [chapters, completedTopicIds, totalTopicCount]);

  function chapterProgressPct(chapter) {
    const topics = Array.isArray(chapter?.topics) ? chapter.topics : [];
    if (!topics.length) return 0;
    const done = topics.filter((t) => completedTopicIds.has(topicCompletionId(t))).length;
    return Math.round((done / topics.length) * 100);
  }

  function startChapter(chapter) {
    const missions = mapChapterTopicsToMissions(chapter, catalog?.subjectName || subjectLabel);
    if (!missions.length) return;
    const subject = catalog?.subjectName || subjectLabel;
    const params = new URLSearchParams({
      subject,
      chapterId: String(chapter.chapterId || ''),
      selfLearn: '1',
    });
    navigate(`/learn/personalized-learning?${params.toString()}`, {
      state: {
        selfLearn: true,
        subject,
        chapterId: chapter.chapterId,
        chapterName: chapter.chapterName,
        missions,
      },
    });
  }

  function toggleChapter(chapterId) {
    setOpenChapterId((current) => (current === chapterId ? null : chapterId));
  }

  function openTopicLesson(topic, chapter, index) {
    const mission = mapTopicToMission(
      topic,
      chapter,
      catalog?.subjectName || subjectLabel,
      index,
    );
    setActiveLesson({
      mission,
      realmName: chapter?.chapterName || catalog?.subjectName || subjectLabel,
    });
  }

  function handleLessonDone() {
    const lesson = activeLesson?.mission?.lesson;
    const id =
      topicCompletionId(lesson) ||
      String(activeLesson?.mission?.title || '').trim();
    if (id) {
      setCompletedTopicIds((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev);
        next.add(id);
        return next;
      });
    }
    setActiveLesson(null);
  }

  function handleLessonClose() {
    setActiveLesson(null);
  }

  return (
    <AppShell>
      <div className="sc-page">
        <header className="learn-top sc-top">
          <div className="sc-crumb">
            <Link to="/learn" className="sc-crumb-link">
              Learn
            </Link>
            <span className="sc-crumb-sep" aria-hidden="true">
              /
            </span>
            <span className="sc-crumb-current">{catalog?.subjectName || subjectLabel}</span>
          </div>
          <LearnAvatarMenu />
        </header>

        {loadState === 'loading' ? (
          <p className="sc-status">Loading chapters…</p>
        ) : null}
        {loadState === 'error' ? (
          <p className="sc-status is-error">{error}</p>
        ) : null}

        {loadState === 'ready' ? (
          <div className="sc-layout">
            <div className="sc-toolbar">
              <h1 className="sc-heading">All Chapters</h1>
              <div
                className="sc-mode-toggle"
                role="group"
                aria-label="Learning mode"
              >
                <button
                  type="button"
                  className={`sc-mode-btn${
                    learningMode === 'standard' ? ' is-active' : ''
                  }`}
                  onClick={() => setLearningMode('standard')}
                >
                  Standard learning
                </button>
                <button
                  type="button"
                  className={`sc-mode-btn${
                    learningMode === 'personalized' ? ' is-active' : ''
                  }`}
                  onClick={() => setLearningMode('personalized')}
                >
                  Personalized learning
                </button>
              </div>
            </div>

            <div className="sc-main">
              <ul className="sc-chapter-list">
                {visibleChapters.map((chapter, index) => {
                  const topics = Array.isArray(chapter.topics) ? chapter.topics : [];
                  const topicCount = topics.length;
                  const num = String(chapter.chapterOrder ?? index + 1).padStart(
                    2,
                    '0',
                  );
                  const chapterKey = chapter.chapterId || num;
                  const isOpen = isStandard && openChapterId === chapterKey;
                  const sortedTopics = [...topics].sort(
                    (a, b) => (a?.topicOrder ?? 0) - (b?.topicOrder ?? 0),
                  );

                  const chapterPct = chapterProgressPct(chapter);

                  return (
                    <li
                      key={chapterKey}
                      className={`sc-chapter-card${isStandard ? ' is-standard' : ''}${
                        isOpen ? ' is-open' : ''
                      }`}
                    >
                      <div className="sc-chapter-head">
                        <div className="sc-chapter-num" aria-hidden="true">
                          {num}
                        </div>
                        <div className="sc-chapter-copy">
                          <h2 className="sc-chapter-name">{chapter.chapterName}</h2>
                          <p className="sc-chapter-meta">
                            {isStandard
                              ? chapterMetaLabel(chapter)
                              : `${topicCount} Topic${topicCount === 1 ? '' : 's'}`}
                          </p>
                          <div className="sc-chapter-progress-row">
                            <div className="sc-chapter-progress" aria-hidden="true">
                              <span
                                className="sc-chapter-progress-fill"
                                style={{ width: `${chapterPct}%` }}
                              />
                            </div>
                            {isStandard ? (
                              <span className="sc-chapter-pct">{chapterPct}%</span>
                            ) : null}
                          </div>
                        </div>

                        {isStandard ? (
                          <button
                            type="button"
                            className="sc-chevron-btn"
                            aria-label={isOpen ? 'Collapse chapter' : 'Expand chapter'}
                            aria-expanded={isOpen}
                            onClick={() => toggleChapter(chapterKey)}
                            disabled={!topicCount}
                          >
                            <ChevronIcon direction={isOpen ? 'up' : 'down'} size={24} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="sc-start-btn"
                            onClick={() => startChapter(chapter)}
                            disabled={!topicCount}
                          >
                            Start
                          </button>
                        )}
                      </div>

                      {isOpen ? (
                        <ul className="sc-topic-list">
                          {sortedTopics.map((topic, topicIndex) => {
                            const topicKey = topic.topicId || `${chapterKey}-${topicIndex}`;
                            const completionId = topicCompletionId(topic);
                            const isDone = completedTopicIds.has(completionId);
                            const isActive =
                              activeLesson?.mission?.lesson?.topicId === topic.topicId ||
                              activeLesson?.mission?.title === topic.topicName;
                            return (
                              <li key={topicKey} className="sc-topic-item">
                                <button
                                  type="button"
                                  className={`sc-topic-btn${isActive ? ' is-active' : ''}${
                                    isDone ? ' is-done' : ''
                                  }`}
                                  onClick={() => openTopicLesson(topic, chapter, topicIndex)}
                                >
                                  {isDone ? (
                                    <TopicCheckIcon />
                                  ) : (
                                    <span className="sc-topic-mark" aria-hidden="true" />
                                  )}
                                  <div className="sc-topic-copy">
                                    <p className="sc-topic-title">
                                      {topicDisplayTitle(topic)}
                                    </p>
                                    <p className="sc-topic-dur">
                                      {topicDurationLabel(topicIndex)}
                                    </p>
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>

              {chapters.length > INITIAL_VISIBLE ? (
                <div className="sc-more-wrap">
                  <button
                    type="button"
                    className="sc-more-btn"
                    onClick={() => setExpanded((v) => !v)}
                  >
                    {expanded ? 'View Less' : 'View More'}
                  </button>
                </div>
              ) : null}
            </div>

            <aside className="sc-side">
              <div className={`sc-summary tone-${String(subjectLabel).toLowerCase()}`}>
                <SubjectArt subject={subjectLabel} />
                <div className="sc-summary-copy">
                  <h2>{catalog?.subjectName || subjectLabel}</h2>
                  <p>
                    {chapters.length} Chapter{chapters.length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="sc-summary-meter">
                  <div className="sc-summary-track">
                    <span
                      className="sc-summary-fill"
                      style={{ width: `${subjectProgressPct}%` }}
                    />
                  </div>
                  <span className="sc-summary-pct">{subjectProgressPct}%</span>
                </div>
              </div>
            </aside>
          </div>
        ) : null}

        {activeLesson ? (
          <LessonSession
            key={activeLesson.mission?.lesson?.topicId || activeLesson.mission?.id}
            mission={activeLesson.mission}
            realmName={activeLesson.realmName}
            studentId={user?.studentId}
            subject={catalog?.subjectName || subjectLabel}
            inStage
            onComplete={handleLessonDone}
            onClose={handleLessonClose}
          />
        ) : null}
      </div>
    </AppShell>
  );
}
