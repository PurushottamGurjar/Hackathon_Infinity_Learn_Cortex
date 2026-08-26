import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import LearnAvatarMenu from '../components/LearnAvatarMenu';
import LessonPlayer from '../components/LessonPlayer';
import { getYoutubeVideoId } from '../utils/youtube';
import { normalizeSelfLearnSubject } from '../api/selflearn';
import { useAuth } from '../auth/AuthContext';
import { filterSubjectsByGoal } from '../utils/subjectsByGoal';
import { getStoredCourse, getStoredTargetExam } from '../api/auth';

const COURSES = [
  'JEE Main Grade 11 Program',
  'JEE Advanced Grade 11, 12 – 1 year',
  'NEET Grade 11 Program',
  'NEET Grade 11, 12 – 1 year',
];

function GradCapIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3L2 8.5L12 14L22 8.5L12 3Z"
        stroke="#2B6DE5"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M5 11V16.5C5 16.5 8 19 12 19C16 19 19 16.5 19 16.5V11"
        stroke="#2B6DE5"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M22 8.5V14" stroke="#2B6DE5" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

const ALL_SUBJECTS = [
  {
    id: 'chemistry',
    name: 'Chemistry',
    tone: 'chem',
    icon: (
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <path
          d="M20 8V22L12 36C10.5 38.5 12.3 42 15.3 42H32.7C35.7 42 37.5 38.5 36 36L28 22V8"
          fill="none"
          stroke="#2B6DE5"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M18 8H30" stroke="#2B6DE5" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M16 32H32" stroke="#2B6DE5" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
      </svg>
    ),
  },
  {
    id: 'mathematics',
    name: 'Mathematics',
    tone: 'math',
    icon: (
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <path
          d="M12 36L22 12H26L36 36"
          fill="none"
          stroke="#E67E22"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M16 28H32" stroke="#E67E22" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M30 14L36 10L40 16" fill="none" stroke="#E67E22" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'physics',
    name: 'Physics',
    tone: 'phys',
    icon: (
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <path
          d="M24 8C18 14 16 20 16 26C16 32 19.5 38 24 40C28.5 38 32 32 32 26C32 20 30 14 24 8Z"
          fill="none"
          stroke="#D4A017"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="26" r="3" fill="#D4A017" />
        <path d="M24 8V14" stroke="#D4A017" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'biology',
    name: 'Biology',
    tone: 'bio',
    icon: (
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <ellipse
          cx="24"
          cy="24"
          rx="10"
          ry="16"
          fill="none"
          stroke="#22a06b"
          strokeWidth="2.4"
        />
        <circle cx="24" cy="24" r="3.5" fill="#22a06b" />
        <path d="M24 8V40M14 24H34" stroke="#22a06b" strokeWidth="2" opacity="0.45" />
      </svg>
    ),
  },
];

const TRENDING = [
  {
    id: 1,
    title: 'Fluorescence',
    url: 'https://www.youtube.com/watch?v=W9p6Y8IW89A',
  },
  {
    id: 2,
    title: 'Flow cytometry',
    url: 'https://www.youtube.com/watch?v=EQXPJ7eeesQ',
  },
  {
    id: 3,
    title: 'Spring mass system',
    url: 'https://www.youtube.com/watch?v=nPZSsmJxy6s',
  },
  {
    id: 4,
    title: 'Chemical bonding',
    url: 'https://www.youtube.com/watch?v=5gEWOh630b8',
  },
].map((v) => {
  const videoId = getYoutubeVideoId(v.url);
  return {
    ...v,
    videoId,
    thumb: videoId
      ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      : '',
  };
});

function LearnVideoModal({ video, onClose }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!video) return null;

  return (
    <div
      className="lesson-session"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={onClose}
    >
      <div className="lesson-session-card" onClick={(e) => e.stopPropagation()}>
        <header className="lesson-session-header">
          <div className="lesson-session-heading">
            <p className="lesson-session-eyebrow">Trending video</p>
            <h2 className="lesson-session-title">{video.title}</h2>
          </div>
          <button
            type="button"
            className="lesson-session-close"
            aria-label="Close video"
            title="Close"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <div className="lesson-session-body">
          <LessonPlayer videoUrl={video.url} title={video.title} />
        </div>
      </div>
    </div>
  );
}

/**
 * Learn — course hub.
 */
export default function LearnPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [course, setCourse] = useState(COURSES[0]);
  const [courseOpen, setCourseOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState('physics');
  const [activeVideo, setActiveVideo] = useState(null);
  const dropdownRef = useRef(null);

  const goalSource =
    user?.course ||
    user?.stream ||
    user?.targetExam ||
    getStoredCourse() ||
    getStoredTargetExam();
  const SUBJECTS = useMemo(
    () => filterSubjectsByGoal(ALL_SUBJECTS, goalSource),
    [goalSource],
  );

  useEffect(() => {
    if (!SUBJECTS.some((s) => s.id === selectedSubject) && SUBJECTS[0]) {
      setSelectedSubject(SUBJECTS[0].id);
    }
  }, [SUBJECTS, selectedSubject]);

  useEffect(() => {
    if (!courseOpen) return undefined;
    function onDocClick(e) {
      if (!dropdownRef.current?.contains(e.target)) setCourseOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setCourseOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [courseOpen]);

  function pickCourse(c) {
    setCourseOpen(false);
    setCourse(c);
  }

  function openSubjectChapters(subject) {
    setSelectedSubject(subject.id);
    const slug = normalizeSelfLearnSubject(subject.name).toLowerCase();
    navigate(`/learn/${encodeURIComponent(slug)}/chapters`);
  }

  return (
    <AppShell>
      <div className="learn-page">
        <header className="learn-top">
          <h1 className="learn-heading">Learn</h1>
          <LearnAvatarMenu />
        </header>

        <div className="learn-grid is-solo">
          <div className="learn-main">
            <section className="learn-section">
              <h2 className="learn-section-title">View Content from your Course</h2>
              <div
                className={`learn-course-dropdown${courseOpen ? ' is-open' : ''}`}
                ref={dropdownRef}
              >
                <button
                  type="button"
                  className="learn-course-trigger"
                  aria-haspopup="listbox"
                  aria-expanded={courseOpen}
                  onClick={() => setCourseOpen((v) => !v)}
                >
                  <span className="learn-course-icon">
                    <GradCapIcon />
                  </span>
                  <span className="learn-course-value">{course}</span>
                  <span className="learn-course-chevron" aria-hidden="true">
                    {courseOpen ? '▴' : '▾'}
                  </span>
                </button>

                {courseOpen ? (
                  <ul className="learn-course-menu" role="listbox" aria-label="Courses">
                    {COURSES.map((c) => {
                      const selected = c === course;
                      return (
                        <li key={c} role="option" aria-selected={selected}>
                          <button
                            type="button"
                            className={`learn-course-option${selected ? ' is-selected' : ''}`}
                            onClick={() => pickCourse(c)}
                          >
                            <span className="learn-radio" aria-hidden="true">
                              <span className="learn-radio-dot" />
                            </span>
                            <span className="learn-course-option-label">{c}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </section>

            <section className="learn-section">
              <h2 className="learn-section-title">Choose a Subject</h2>
              <div className="learn-subjects">
                {SUBJECTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`learn-subject tone-${s.tone}${
                      selectedSubject === s.id ? ' is-selected' : ''
                    }`}
                    onClick={() => openSubjectChapters(s)}
                  >
                    <span className="learn-subject-icon">{s.icon}</span>
                    <span className="learn-subject-name">{s.name}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>

        <section className="learn-trending">
          <div className="learn-trending-head">
            <h2>Trending videos</h2>
            <button type="button" className="learn-view-all">
              View All
            </button>
          </div>
          <div className="learn-videos">
            {TRENDING.map((v) => (
              <button
                key={v.id}
                type="button"
                className="learn-video-card"
                onClick={() => setActiveVideo(v)}
              >
                <div
                  className="learn-video-thumb"
                  style={
                    v.thumb
                      ? { backgroundImage: `url(${v.thumb})` }
                      : undefined
                  }
                >
                  <span className="learn-video-play" aria-hidden="true">
                    ▶
                  </span>
                </div>
                <h3>{v.title}</h3>
              </button>
            ))}
          </div>
        </section>
      </div>

      {activeVideo ? (
        <LearnVideoModal
          video={activeVideo}
          onClose={() => setActiveVideo(null)}
        />
      ) : null}
    </AppShell>
  );
}
