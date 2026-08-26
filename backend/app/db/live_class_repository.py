"""MongoDB persistence for scheduled live classes."""

from __future__ import annotations

import secrets
import string
from datetime import datetime, timezone
from typing import Any, Optional

from app.db.mongo import get_live_classes_collection
from app.models.live_class_models import ScheduleClassRequest


def _strip_id(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    if not doc:
        return None
    payload = dict(doc)
    payload.pop("_id", None)
    return payload


def generate_class_id() -> str:
    """Generate a short unique class id, e.g. cls_93jd93kd."""
    alphabet = string.ascii_lowercase + string.digits
    suffix = "".join(secrets.choice(alphabet) for _ in range(8))
    return f"cls_{suffix}"


def create_live_class(payload: ScheduleClassRequest) -> dict[str, Any]:
    """Insert a scheduled live class and return the stored document."""
    collection = get_live_classes_collection()

    # Retry a few times in the rare case of classId collision.
    for _ in range(5):
        class_id = generate_class_id()
        if collection.find_one({"classId": class_id}) is None:
            break
    else:
        class_id = generate_class_id()

    now = datetime.now(timezone.utc)
    document = {
        "classId": class_id,
        "subject": payload.subject.strip(),
        "chapterName": payload.chapterName.strip(),
        "topicName": payload.topicName.strip(),
        "subTopics": [item.strip() for item in payload.subTopics if item.strip()],
        "teacherName": payload.teacherName.strip(),
        "teacherId": payload.teacherId.strip(),
        "zoomLink": payload.zoomLink.strip(),
        "imageUrl": payload.imageUrl.strip() if payload.imageUrl else None,
        "scheduledAt": payload.scheduledAt,
        "durationMinutes": payload.durationMinutes,
        "status": "scheduled",
        "createdAt": now,
        "updatedAt": now,
    }

    collection.insert_one(document)
    return _strip_id(document) or document


def get_live_class_by_id(class_id: str) -> dict[str, Any] | None:
    return _strip_id(
        get_live_classes_collection().find_one({"classId": class_id})
    )


def list_live_classes(
    *,
    subject: Optional[str] = None,
    teacher_id: Optional[str] = None,
    upcoming_only: bool = False,
    limit: int = 50,
) -> list[dict[str, Any]]:
    """List live classes for the student portal (and admin views)."""
    query: dict[str, Any] = {}
    if subject:
        query["subject"] = {"$regex": f"^{subject.strip()}$", "$options": "i"}
    if teacher_id:
        query["teacherId"] = teacher_id.strip()
    if upcoming_only:
        query["scheduledAt"] = {"$gte": datetime.now(timezone.utc)}

    cursor = (
        get_live_classes_collection()
        .find(query)
        .sort("scheduledAt", 1)
        .limit(max(1, min(limit, 200)))
    )
    return [_strip_id(doc) for doc in cursor if doc]
