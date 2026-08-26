"""Subject-filtered learning plan from saved roadmap + topic JSON lessons.

Personalized Learning shows only the topics currently on the student's
Home roadmap for that subject (Today + Tomorrow), not the full chapter dump.
"""

from __future__ import annotations

from typing import Any

from app.db.student_repository import (
    ensure_student_roadmap,
    get_roadmap_by_student,
    get_student_by_id,
)


def _norm(value: str | None) -> str:
    return " ".join(str(value or "").strip().lower().split())


def _subject_aliases(subject: str) -> set[str]:
    key = _norm(subject)
    aliases = {key}
    if key in {"math", "maths", "mathematics"}:
        aliases.update({"math", "maths", "mathematics"})
    if key in {"chem", "chemistry"}:
        aliases.update({"chem", "chemistry"})
    if key in {"phys", "physics"}:
        aliases.update({"phys", "physics"})
    if key in {"bio", "biology"}:
        aliases.update({"bio", "biology"})
    return aliases


def _matches_subject(step: dict[str, Any], subject: str) -> bool:
    aliases = _subject_aliases(subject)
    return (
        _norm(step.get("subject")) in aliases
        or _norm(step.get("catalogSubject")) in aliases
    )


def _is_home_slot(step: dict[str, Any]) -> bool:
    """Match Home UI: only Today + Tomorrow — never completed/Done extras."""
    label = str(step.get("dayLabel") or "")
    status = str(step.get("status") or "").lower()
    if status in {"completed", "done"} or label == "Done":
        return False
    if label in {"Today", "Tomorrow"}:
        return True
    # Pending items still in today's pack (label may be missing briefly)
    if status in {"pending", "active", "in_progress"} and not label.startswith("Day"):
        return True
    return False


def _lesson_from_curriculum(
    curriculum: list[dict[str, Any]],
    topic_id: str | None,
) -> dict[str, Any] | None:
    if not topic_id:
        return None
    for item in curriculum:
        if item.get("topicId") == topic_id:
            video = item.get("video")
            return {
                "topicId": item.get("topicId"),
                "topicName": item.get("topic"),
                "topicOrder": item.get("topicOrder"),
                "learningObjective": item.get("learningObjective"),
                "keywords": item.get("keywords") or [],
                "prerequisites": item.get("prerequisites") or [],
                "video": video,
                "mcqs": item.get("mcqs") or [],
                "chapterId": item.get("chapterId"),
                "chapterName": item.get("chapter"),
                "subject": item.get("subject"),
            }
    return None


def _home_slots_for_subject(
    roadmap: dict[str, Any],
    subject: str,
) -> list[dict[str, Any]]:
    """
    Build the same topic list Home uses for a subject:
    Today + Tomorrow from curriculum (source of truth), not related-topic chapters.
    """
    from app.services.daily_roadmap_service import _to_roadmap_steps

    curriculum = list(roadmap.get("curriculum") or [])
    if curriculum:
        filtered = [
            dict(item)
            for item in curriculum
            if _matches_subject(item, subject) and _is_home_slot(item)
        ]
        if filtered:
            # Preserve study-day order: Today first, then Tomorrow
            def sort_key(item: dict[str, Any]) -> tuple[int, int]:
                label = str(item.get("dayLabel") or "")
                if label == "Today" or str(item.get("status") or "").lower() == "pending":
                    day = 0
                elif label == "Tomorrow":
                    day = 1
                else:
                    day = 2
                return (day, int(item.get("order") or item.get("topicOrder") or 0))

            filtered.sort(key=sort_key)
            return _to_roadmap_steps(filtered)

    # Fallback to saved visible roadmap list
    visible = roadmap.get("roadmap") or []
    return [
        dict(step)
        for step in visible
        if _matches_subject(step, subject) and _is_home_slot(step)
    ]


def get_subject_plan(student_id: str, subject: str) -> dict[str, Any] | None:
    student = get_student_by_id(student_id)
    if student is None:
        return None

    roadmap = ensure_student_roadmap(student_id) or get_roadmap_by_student(student_id) or {}
    if not _norm(subject):
        raise ValueError("subject is required")

    curriculum = roadmap.get("curriculum") or []
    topics = _home_slots_for_subject(roadmap, subject)

    # Enrich lesson payloads from full curriculum (videos/MCQs)
    normalized: list[dict[str, Any]] = []
    for i, step in enumerate(topics, start=1):
        item = dict(step)
        item["step"] = i
        item.setdefault("subject", subject.title())
        item.setdefault(
            "category",
            item.get("category") or item.get("chapterName") or subject.title(),
        )
        if not item.get("lesson") or not (item.get("lesson") or {}).get("video"):
            lesson = _lesson_from_curriculum(curriculum, item.get("topicId"))
            if lesson:
                item["lesson"] = lesson
        if not item.get("lesson") and item.get("topicId"):
            item["lesson"] = {
                "topicId": item.get("topicId"),
                "topicName": item.get("topic") or item.get("chapter"),
                "topicOrder": i,
                "video": None,
                "mcqs": [],
                "chapterName": item.get("chapterName") or item.get("chapter"),
                "subject": item.get("subject"),
            }
        normalized.append(item)

    next_action = roadmap.get("nextBestLearningAction")
    if normalized:
        pending = next(
            (
                t
                for t in normalized
                if str(t.get("status") or "").lower() == "pending"
                or t.get("dayLabel") == "Today"
            ),
            normalized[0],
        )
        if not next_action or not _matches_subject(
            {
                "subject": next_action.get("subject"),
                "catalogSubject": next_action.get("subject"),
            },
            subject,
        ):
            next_action = {
                "priority": "High",
                "concept": pending.get("topic") or pending.get("chapter"),
                "reason": (
                    f"Continue your {subject.title()} roadmap with "
                    f"{pending.get('topic') or pending.get('chapter')}."
                ),
                "estimatedTime": pending.get("estimatedTime"),
                "expectedImprovement": 8,
                "topicId": pending.get("topicId"),
                "subject": pending.get("subject"),
            }

    display_subject = subject.title()
    if _norm(subject) in {"math", "maths", "mathematics"}:
        display_subject = "Mathematics"

    return {
        "studentId": student_id,
        "studentName": student.get("name"),
        "subject": display_subject,
        "goal": roadmap.get("goal") or student.get("goal"),
        "currentStatus": roadmap.get("currentStatus"),
        "nextBestLearningAction": next_action,
        "topics": normalized,
        "roadmap": normalized,
        "todayPlan": roadmap.get("todayPlan"),
        "milestones": roadmap.get("milestones") or [],
        "summary": {
            "topicCount": len(normalized),
            "subject": display_subject,
            "source": "roadmap-home-slots",
        },
    }
