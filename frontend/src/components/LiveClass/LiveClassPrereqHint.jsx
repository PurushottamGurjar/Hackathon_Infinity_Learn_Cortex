import { weakConceptLabel } from '../../api/learning';

/**
 * Compact prereq strip for live-class cards / modal.
 */
export default function LiveClassPrereqHint({
  weakTopics = [],
  chapterName,
  topicName,
  compact = false,
}) {
  const labels = [];
  const seen = new Set();
  const max = compact ? 3 : 4;
  for (const doc of weakTopics || []) {
    const label = typeof doc === 'string' ? doc : weakConceptLabel(doc);
    const key = String(label || '')
      .trim()
      .toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
    if (labels.length >= max) break;
  }

  const extra =
    (weakTopics?.length || 0) > labels.length
      ? (weakTopics.length || 0) - labels.length
      : 0;

  return (
    <aside
      className={`lc-prereq-hint${compact ? ' is-compact' : ''}`}
      aria-label="Live class prerequisites"
    >
      <div className="lc-prereq-hint-row">
        <span className="lc-prereq-hint-icon" aria-hidden="true">
          !
        </span>
        <div className="lc-prereq-hint-copy">
          <p className="lc-prereq-hint-title">
            {labels.length
              ? 'Weak prereqs — revise before class'
              : 'Revise basics before class'}
          </p>
          {!compact ? (
            <p className="lc-prereq-hint-body">
              Required for {topicName || chapterName || 'this session'}.
            </p>
          ) : null}
        </div>
      </div>

      {labels.length ? (
        <ul className="lc-prereq-hint-list">
          {labels.map((label) => (
            <li key={label}>
              <span className="lc-prereq-hint-chip" title={label}>
                {label}
              </span>
            </li>
          ))}
          {extra > 0 ? (
            <li>
              <span className="lc-prereq-hint-chip is-more">+{extra}</span>
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="lc-prereq-hint-empty">
          {chapterName || 'Chapter'} · no weak gaps flagged
        </p>
      )}
    </aside>
  );
}
