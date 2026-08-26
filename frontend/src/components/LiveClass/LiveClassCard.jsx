import { formatClassWhen } from '../../api/liveClasses';
import LiveClassPrereqHint from './LiveClassPrereqHint';

const SUBJECT_TONE = {
  physics: 'physics',
  chemistry: 'chemistry',
  biology: 'biology',
  maths: 'maths',
  math: 'maths',
  mathematics: 'maths',
};

function subjectTone(subject) {
  const key = String(subject || '')
    .trim()
    .toLowerCase();
  return SUBJECT_TONE[key] || 'general';
}

/**
 * Illustrative live-class card — banner opens detail modal; prereq CTA starts path.
 */
export default function LiveClassCard({
  cls,
  variant = 'upcoming',
  onOpenDetails,
  onCompletePrerequisites,
  starting = false,
  weakTopics = [],
}) {
  const when = formatClassWhen(cls);
  const tone = subjectTone(cls?.subject);
  const initial = String(cls?.subject || 'C').trim().charAt(0).toUpperCase();
  const canStart = Boolean(cls?.topicName || cls?.topic || cls?.subject);

  return (
    <article
      className={`lc-card tone-${variant} subject-${tone}`}
      onClick={() => onOpenDetails?.(cls)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetails?.(cls);
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="lc-card-banner" aria-hidden="true">
        <span className="lc-card-orb">{initial}</span>
        <span className="lc-card-banner-glow" />
        <span className="lc-card-banner-hint">View class</span>
      </div>

      <div className="lc-card-body">
        <div className="lc-card-meta">
          <span className="lc-card-subject">{cls.subject}</span>
          {variant === 'ongoing' ? (
            <span className="lc-card-pill">Live now</span>
          ) : variant === 'past' ? (
            <span className="lc-card-pill is-past">Completed</span>
          ) : (
            <span className="lc-card-pill is-soon">Upcoming</span>
          )}
        </div>

        <p className="lc-card-label">Chapter</p>
        <p className="lc-card-chapter">{cls.chapterName}</p>

        <p className="lc-card-label">Topic</p>
        <h3 className="lc-card-title">{cls.topicName}</h3>

        <div className="lc-card-footer">
          <div>
            <p className="lc-card-label">Teacher</p>
            <p className="lc-card-teacher">{cls.teacherName}</p>
          </div>
          <div>
            <p className="lc-card-label">Schedule</p>
            <p className="lc-card-when">{when}</p>
          </div>
        </div>

        {variant !== 'past' ? (
          <>
            {weakTopics.length ? (
              <div
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <LiveClassPrereqHint
                  compact
                  weakTopics={weakTopics}
                  chapterName={cls?.chapterName}
                  topicName={cls?.topicName || cls?.topic}
                />
              </div>
            ) : null}
            <button
              type="button"
              className={`lc-card-prereq${weakTopics.length ? '' : ' is-ready'}`}
              disabled={weakTopics.length ? !canStart || starting : starting}
              onClick={(e) => {
                e.stopPropagation();
                onCompletePrerequisites?.(cls);
              }}
            >
              {starting
                ? 'Loading…'
                : weakTopics.length
                  ? 'Study before class'
                  : "You're ready — View class"}
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}
