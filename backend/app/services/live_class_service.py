"""Match live-class prerequisites against a student's weak topics."""

from __future__ import annotations

from typing import Any

from app.db.learning_repository import list_concept_mastery
from app.db.student_repository import get_quizzes_by_student, get_student_by_id
from app.services.student_intelligence import identify_weak_concepts


def _normalize(text: str) -> str:
    return " ".join(str(text or "").strip().lower().split())


def _student_weak_topic_index(student: dict[str, Any], quizzes: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Build concept -> weakness details from mastery, profile, and quizzes."""
    index: dict[str, dict[str, Any]] = {}

    student_id = student.get("studentId")
    if student_id:
        for doc in list_concept_mastery(student_id):
            if doc.get("classification") != "Weak":
                continue
            concept = doc.get("concept")
            if not concept:
                continue
            key = _normalize(concept)
            index[key] = {
                "concept": concept,
                "accuracy": doc.get("mastery"),
                "retention": student.get("retentionScore"),
                "lastRevision": student.get("lastRevisionDate"),
                "source": "concept_mastery",
            }

    for item in student.get("weakConcepts") or []:
        if isinstance(item, str):
            concept = item
            accuracy = None
            retention = None
            last_revision = None
        else:
            concept = item.get("concept")
            accuracy = item.get("mastery", item.get("accuracy"))
            retention = item.get("retention")
            last_revision = item.get("lastRevision")
        if not concept:
            continue
        key = _normalize(concept)
        if key in index:
            continue
        index[key] = {
            "concept": concept,
            "accuracy": accuracy,
            "retention": retention,
            "lastRevision": last_revision,
            "source": "weakConcepts",
        }

    for item in identify_weak_concepts(quizzes):
        concept = item.get("concept")
        if not concept:
            continue
        key = _normalize(concept)
        existing = index.get(key)
        if existing:
            # Keep the lower accuracy signal
            if item.get("accuracy") is not None:
                prev = existing.get("accuracy")
                if prev is None or item["accuracy"] < prev:
                    existing["accuracy"] = item["accuracy"]
            existing["source"] = "weakConcepts+quizzes"
        else:
            index[key] = {
                "concept": concept,
                "accuracy": item.get("accuracy"),
                "retention": None,
                "lastRevision": None,
                "source": "quizzes",
            }

    # Also treat low-scoring quizHistory chapters as weak
    for quiz in student.get("quizHistory") or []:
        chapter = quiz.get("chapter")
        score = quiz.get("score")
        if not chapter or score is None or score >= 60:
            continue
        key = _normalize(chapter)
        existing = index.get(key)
        if existing:
            prev = existing.get("accuracy")
            if prev is None or score < prev:
                existing["accuracy"] = score
            if not existing.get("lastRevision"):
                existing["lastRevision"] = quiz.get("date")
        else:
            index[key] = {
                "concept": chapter,
                "accuracy": score,
                "retention": None,
                "lastRevision": quiz.get("date"),
                "source": "quizHistory",
            }

    return index


def _match_prerequisite(
    prerequisite: str,
    weak_index: dict[str, dict[str, Any]],
) -> dict[str, Any] | None:
    """Exact normalized match, then substring containment either way."""
    key = _normalize(prerequisite)
    if not key:
        return None

    if key in weak_index:
        return weak_index[key]

    for weak_key, details in weak_index.items():
        if key in weak_key or weak_key in key:
            return details

    return None


def find_weak_prerequisites(
    student_id: str,
    live_class_topic: str,
    prerequisites: list[str],
) -> dict[str, Any] | None:
    student = get_student_by_id(student_id)
    if student is None:
        return None

    quizzes = get_quizzes_by_student(student_id)
    weak_index = _student_weak_topic_index(student, quizzes)

    cleaned_prereqs = [p.strip() for p in prerequisites if str(p).strip()]
    weak_prerequisites: list[dict[str, Any]] = []
    ready_prerequisites: list[str] = []
    seen_weak: set[str] = set()

    for prereq in cleaned_prereqs:
        match = _match_prerequisite(prereq, weak_index)
        if match:
            concept_key = _normalize(match["concept"])
            if concept_key in seen_weak:
                continue
            seen_weak.add(concept_key)
            weak_prerequisites.append(
                {
                    "prerequisite": prereq,
                    "matchedConcept": match["concept"],
                    "accuracy": match.get("accuracy"),
                    "retention": match.get("retention"),
                    "lastRevision": match.get("lastRevision"),
                    "source": match.get("source"),
                    "reason": (
                        f"Weak in {match['concept']}"
                        + (
                            f" (accuracy {match['accuracy']}%)"
                            if match.get("accuracy") is not None
                            else ""
                        )
                        + (
                            f", retention {match['retention']}%"
                            if match.get("retention") is not None
                            else ""
                        )
                    ),
                }
            )
        else:
            ready_prerequisites.append(prereq)

    # Sort weakest first
    weak_prerequisites.sort(
        key=lambda item: (
            item.get("accuracy") if item.get("accuracy") is not None else 999,
            item.get("retention") if item.get("retention") is not None else 999,
        )
    )

    return {
        "studentId": student_id,
        "studentName": student.get("name"),
        "liveClassTopic": live_class_topic,
        "prerequisites": cleaned_prereqs,
        "weakPrerequisites": weak_prerequisites,
        "readyPrerequisites": ready_prerequisites,
        "summary": {
            "totalPrerequisites": len(cleaned_prereqs),
            "weakCount": len(weak_prerequisites),
            "readyCount": len(ready_prerequisites),
        },
    }
