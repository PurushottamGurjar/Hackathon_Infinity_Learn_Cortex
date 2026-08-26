from datetime import datetime, timezone
from typing import Any

from app.db.mongo import (
    get_concept_mastery_collection,
    get_learning_events_collection,
    get_students_collection,
)


def _strip_id(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    if not doc:
        return None
    payload = dict(doc)
    payload.pop("_id", None)
    return payload


def insert_learning_event(event: dict[str, Any]) -> str:
    """Store a learning event and return its string id."""
    payload = dict(event)
    payload.pop("_id", None)
    result = get_learning_events_collection().insert_one(payload)
    return str(result.inserted_id)


def list_learning_events(student_id: str, limit: int = 50) -> list[dict[str, Any]]:
    docs = (
        get_learning_events_collection()
        .find({"studentId": student_id})
        .sort("attemptedAt", -1)
        .limit(limit)
    )
    return [_strip_id(doc) for doc in docs]


def list_learning_events_in_range(
    student_id: str,
    start: datetime,
    end: datetime | None = None,
) -> list[dict[str, Any]]:
    """Fetch learning events between start and end, oldest first."""
    end = end or datetime.now(timezone.utc)
    start_iso = start.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
    end_iso = end.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")

    docs = (
        get_learning_events_collection()
        .find(
            {
                "studentId": student_id,
                "attemptedAt": {"$gte": start_iso, "$lte": end_iso},
            }
        )
        .sort("attemptedAt", 1)
    )
    return [_strip_id(doc) for doc in docs]


def get_concept_mastery(student_id: str, concept: str) -> dict[str, Any] | None:
    return _strip_id(
        get_concept_mastery_collection().find_one(
            {"studentId": student_id, "concept": concept}
        )
    )


def list_concept_mastery(student_id: str) -> list[dict[str, Any]]:
    docs = get_concept_mastery_collection().find({"studentId": student_id})
    return [_strip_id(doc) for doc in docs]


def upsert_concept_mastery(doc: dict[str, Any]) -> dict[str, Any]:
    payload = dict(doc)
    payload.pop("_id", None)
    payload["updatedAt"] = datetime.now(timezone.utc).isoformat()

    get_concept_mastery_collection().update_one(
        {"studentId": payload["studentId"], "concept": payload["concept"]},
        {"$set": payload},
        upsert=True,
    )
    return payload


def update_student_mastery_profile(
    student_id: str,
    profile_fields: dict[str, Any],
) -> None:
    """Persist derived mastery fields onto the student document."""
    payload = dict(profile_fields)
    payload["updatedAt"] = datetime.now(timezone.utc).isoformat()
    get_students_collection().update_one(
        {"studentId": student_id},
        {"$set": payload},
    )
