/**
 * In-portal live class panel (Zoom disabled).
 */
export default function LiveClassRoom({ cls, onLeave }) {
  return (
    <div className="lc-room">
      <div className="lc-room-bar">
        <div className="lc-room-info">
          <button type="button" className="lc-room-back" onClick={onLeave}>
            ← Leave class
          </button>
          <div className="lc-room-titles">
            <p className="lc-room-subject">{cls?.subject}</p>
            <h2 className="lc-room-title">{cls?.topicName}</h2>
            <p className="lc-room-teacher">{cls?.teacherName}</p>
          </div>
        </div>
      </div>

      <div className="lc-room-stage">
        <div className="lc-room-stage-card">
          <p className="lc-room-stage-kicker">In class</p>
          <h3 className="lc-room-stage-title">{cls?.topicName}</h3>
          <p className="lc-room-stage-copy">
            Zoom join is disabled for this session.
          </p>
        </div>
      </div>
    </div>
  );
}
