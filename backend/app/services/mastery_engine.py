"""Concept mastery engine — continuous learning from quiz events."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from app.db.learning_repository import (
    get_concept_mastery,
    insert_learning_event,
    list_concept_mastery,
    update_student_mastery_profile,
    upsert_concept_mastery,
)
from app.db.student_repository import get_student_by_id
from app.services.knowledge_graph_service import (
    get_learning_time,
    get_prerequisites,
    get_resources,
)


EMA_PREVIOUS_WEIGHT = 0.6
EMA_SESSION_WEIGHT = 0.4

STRONG_THRESHOLD = 80
AVERAGE_THRESHOLD = 60


def classify_mastery(mastery: float) -> str:
    if mastery >= STRONG_THRESHOLD:
        return "Strong"
    if mastery >= AVERAGE_THRESHOLD:
        return "Average"
    return "Weak"


def update_mastery_score(previous: float | None, session_accuracy: float) -> float:
    """
    Exponential moving average so recent sessions matter more.

    Attempt 1: 33% → 33
    Attempt 2: 100% → ~60
    Attempt 3: 100% → ~76–78
    """
    if previous is None:
        return round(session_accuracy, 2)

    mastery = (
        EMA_PREVIOUS_WEIGHT * previous
        + EMA_SESSION_WEIGHT * session_accuracy
    )
    return round(max(0.0, min(100.0, mastery)), 2)


def _resolve_concept(topic: str, sub_topic: str | None) -> str:
    """Mastery is tracked on subTopic when present, otherwise topic."""
    concept = (sub_topic or topic or "").strip()
    if not concept:
        raise ValueError("topic or subTopic is required to update mastery")
    return concept


def _build_profile_snapshot(student_id: str) -> dict[str, Any]:
    mastery_docs = list_concept_mastery(student_id)

    concept_mastery = {
        doc["concept"]: doc["mastery"] for doc in mastery_docs
    }

    weak_concepts = [
        {
            "concept": doc["concept"],
            "mastery": doc["mastery"],
            "accuracy": doc["mastery"],
            "classification": doc["classification"],
            "attempts": doc.get("attempts", 0),
            "subject": doc.get("subject"),
        }
        for doc in mastery_docs
        if doc.get("classification") == "Weak"
    ]
    weak_concepts.sort(key=lambda item: item["mastery"])

    average_concepts = [
        {
            "concept": doc["concept"],
            "mastery": doc["mastery"],
            "classification": doc["classification"],
        }
        for doc in mastery_docs
        if doc.get("classification") == "Average"
    ]

    strong_concepts = [
        doc["concept"]
        for doc in mastery_docs
        if doc.get("classification") == "Strong"
    ]

    overall = (
        round(sum(concept_mastery.values()) / len(concept_mastery), 2)
        if concept_mastery
        else 0
    )

    # Confidence tracks recent mastery trend
    if mastery_docs:
        recent = sorted(
            mastery_docs,
            key=lambda d: d.get("updatedAt") or "",
            reverse=True,
        )[:5]
        confidence = round(
            sum(d["mastery"] for d in recent) / len(recent),
            2,
        )
    else:
        confidence = 0

    return {
        "overallAccuracy": overall,
        "confidenceScore": confidence,
        "conceptMastery": concept_mastery,
        "weakConcepts": weak_concepts,
        "averageConcepts": average_concepts,
        "strongConcepts": strong_concepts,
    }


def _knowledge_graph_next_action(
    student_id: str,
    topic: str,
    weak_updated: list[dict[str, Any]],
) -> dict[str, Any]:
    """Use KG prerequisites of the studied topic + fresh weak mastery."""
    if weak_updated:
        target = weak_updated[0]["concept"]
        reason = (
            f"{topic} depends on solid understanding of {target}. "
            f"Current mastery is {weak_updated[0]['mastery']}%."
        )
    else:
        prereqs = get_prerequisites(topic)
        mastery_map = {
            doc["concept"]: doc
            for doc in list_concept_mastery(student_id)
        }
        weakest_prereq = None
        for prereq in prereqs:
            doc = mastery_map.get(prereq)
            if doc and doc.get("classification") == "Weak":
                if weakest_prereq is None or doc["mastery"] < weakest_prereq["mastery"]:
                    weakest_prereq = doc

        if weakest_prereq:
            target = weakest_prereq["concept"]
            reason = (
                f"{topic} requires {target}. "
                f"Mastery is only {weakest_prereq['mastery']}%."
            )
        else:
            target = topic
            reason = f"Continue practice on {topic} to lock in gains."

    estimated_time = get_learning_time(target) or 45
    resources = get_resources(target)

    return {
        "priority": "High",
        "concept": target,
        "watch": f"{target} Basics",
        "solve": "20 Questions",
        "estimatedTime": estimated_time,
        "reason": reason,
        "resources": resources if isinstance(resources, dict) else resources,
    }


def apply_concept_session_outcomes(
    student_id: str,
    outcomes_by_concept: dict[str, list[bool]],
    meta_by_concept: dict[str, dict[str, Any]] | None = None,
    attempted_at: str | None = None,
) -> list[dict[str, Any]]:
    """
    Update mastery for multiple concepts from one quiz session.

    Each concept gets its own session accuracy EMA update.
    """
    meta_by_concept = meta_by_concept or {}
    attempted_at = attempted_at or datetime.now(timezone.utc).isoformat()
    updated: list[dict[str, Any]] = []

    for concept, outcomes in outcomes_by_concept.items():
        if not outcomes:
            continue

        session_total = len(outcomes)
        session_correct = sum(1 for o in outcomes if o)
        session_accuracy = round((session_correct / session_total) * 100, 2)

        existing = get_concept_mastery(student_id, concept)
        previous_mastery = existing.get("mastery") if existing else None
        history = list(existing.get("history") or []) if existing else []
        history.extend(outcomes)

        mastery = update_mastery_score(previous_mastery, session_accuracy)
        classification = classify_mastery(mastery)

        attempts = (existing.get("attempts") if existing else 0) + session_total
        correct = (existing.get("correct") if existing else 0) + session_correct

        meta = meta_by_concept.get(concept) or {}
        saved = upsert_concept_mastery(
            {
                "studentId": student_id,
                "concept": concept,
                "subject": meta.get("subject"),
                "topic": meta.get("topic") or concept,
                "subTopic": meta.get("subTopic"),
                "history": history[-50:],
                "attempts": attempts,
                "correct": correct,
                "mastery": mastery,
                "classification": classification,
                "lastSessionAccuracy": session_accuracy,
                "lastAttemptedAt": attempted_at,
            }
        )

        updated.append(
            {
                "concept": concept,
                "sessionAccuracy": session_accuracy,
                "previousMastery": previous_mastery,
                "mastery": saved["mastery"],
                "classification": saved["classification"],
                "attempts": saved["attempts"],
                "correct": saved["correct"],
                "history": saved["history"],
            }
        )

    return updated


def process_learning_event(
    student_id: str,
    subject: str,
    topic: str,
    questions: list[dict[str, Any]],
    sub_topic: str | None = None,
    attempted_at: str | None = None,
) -> dict[str, Any] | None:
    """
    Receive event → store → update concept mastery → update student profile
    → return KG-driven next action.
    """
    student = get_student_by_id(student_id)
    if student is None:
        return None

    if not questions:
        raise ValueError("questions must not be empty")

    attempted_at = attempted_at or datetime.now(timezone.utc).isoformat()
    correct_count = sum(1 for q in questions if q.get("correct"))
    total = len(questions)
    event_accuracy = round((correct_count / total) * 100, 2)

    event_doc = {
        "eventId": f"EVT-{uuid4().hex[:10].upper()}",
        "studentId": student_id,
        "subject": subject,
        "topic": topic,
        "subTopic": sub_topic,
        "questions": questions,
        "attemptedAt": attempted_at,
        "correctCount": correct_count,
        "totalQuestions": total,
        "eventAccuracy": event_accuracy,
    }
    insert_learning_event(event_doc)

    # One concept per event: subTopic (preferred) or topic
    concept = _resolve_concept(topic, sub_topic)
    outcomes = [bool(q.get("correct")) for q in questions]
    session_correct = sum(1 for o in outcomes if o)
    session_total = len(outcomes)
    session_accuracy = event_accuracy

    existing = get_concept_mastery(student_id, concept)
    previous_mastery = existing.get("mastery") if existing else None
    history = list(existing.get("history") or []) if existing else []
    history.extend(outcomes)

    mastery = update_mastery_score(previous_mastery, session_accuracy)
    classification = classify_mastery(mastery)

    attempts = (existing.get("attempts") if existing else 0) + session_total
    correct = (existing.get("correct") if existing else 0) + session_correct

    saved = upsert_concept_mastery(
        {
            "studentId": student_id,
            "concept": concept,
            "subject": subject,
            "topic": topic,
            "subTopic": sub_topic,
            "history": history[-50:],
            "attempts": attempts,
            "correct": correct,
            "mastery": mastery,
            "classification": classification,
            "lastSessionAccuracy": session_accuracy,
        }
    )

    updated_concepts = [
        {
            "concept": concept,
            "sessionAccuracy": session_accuracy,
            "previousMastery": previous_mastery,
            "mastery": saved["mastery"],
            "classification": saved["classification"],
            "attempts": saved["attempts"],
            "correct": saved["correct"],
            "history": saved["history"],
        }
    ]

    snapshot = _build_profile_snapshot(student_id)

    # Retention bumps when the student just practiced
    retention = 90

    student_update = {
        **snapshot,
        "retentionScore": retention,
        "lastRevisionDate": attempted_at[:10],
        "lastLearningEventAt": attempted_at,
        "lastLearningTopic": topic,
    }
    update_student_mastery_profile(student_id, student_update)

    weak_updated = [
        c for c in updated_concepts if c["classification"] == "Weak"
    ]
    next_action = _knowledge_graph_next_action(
        student_id=student_id,
        topic=topic,
        weak_updated=weak_updated,
    )

    # Advance daily syllabus roadmap when practice is strong enough
    roadmap_progress = None
    try:
        from app.services.daily_roadmap_service import mark_topic_studied

        roadmap_progress = mark_topic_studied(
            student_id,
            topic=sub_topic or topic,
            chapter=topic,
            subject=subject,
            mastery=mastery,
        )
    except Exception:
        roadmap_progress = None

    return {
        "success": True,
        "eventId": event_doc["eventId"],
        "studentId": student_id,
        "subject": subject,
        "topic": topic,
        "subTopic": sub_topic,
        "attemptedAt": attempted_at,
        "eventAccuracy": event_accuracy,
        "updatedConcepts": updated_concepts,
        "profile": {
            "overallAccuracy": snapshot["overallAccuracy"],
            "confidence": snapshot["confidenceScore"],
            "retention": retention,
            "weakConcepts": [c["concept"] for c in snapshot["weakConcepts"]],
            "strongConcepts": snapshot["strongConcepts"],
            "averageConcepts": [
                c["concept"] for c in snapshot["averageConcepts"]
            ],
            "conceptMastery": snapshot["conceptMastery"],
        },
        "nextAction": next_action,
        "todayPlan": (roadmap_progress or {}).get("todayPlan"),
    }
