from datetime import datetime, timezone
from typing import Any

from app.db.mongo import get_journey_progress_collection

def _normalize_subject(subject: str) -> str:
    return (subject or "").strip()

def get_journey_progress(student_id: str, subject: str) -> dict[str, Any] | None:
    """Load saved progress for this student + subject."""
    doc = get_journey_progress_collection().find_one(
        {
            "studentId": student_id,
            "subject": _normalize_subject(subject),
        }
    )
    if not doc:
        return None
    doc.pop("_id", None)
    return doc

def mark_topic_complete(
    student_id: str,
    subject: str,
    topic_id: str,
    stars: int = 0,
) -> dict[str, Any]:
    """
    Add topicId to completed list and store stars.
    Uses $addToSet so completing twice doesn't duplicate.
    """
    subject_norm = _normalize_subject(subject)
    stars = max(0, min(3, int(stars or 0)))
    now = datetime.now(timezone.utc).isoformat()
    get_journey_progress_collection().update_one(
        {"studentId": student_id, "subject": subject_norm},
        {
            "$addToSet": {"completedTopicIds": topic_id},
            "$set": {
                f"starsByTopicId.{topic_id}": stars,
                "updatedAt": now,
            },
            "$setOnInsert": {
                "studentId": student_id,
                "subject": subject_norm,
            },
        },
        upsert=True,
    )
    return get_journey_progress(student_id, subject_norm) or {
        "studentId": student_id,
        "subject": subject_norm,
        "completedTopicIds": [topic_id],
        "starsByTopicId": {topic_id: stars},
        "updatedAt": now,
    }