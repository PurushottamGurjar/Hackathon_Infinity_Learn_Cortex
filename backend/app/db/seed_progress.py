"""Seed realistic multi-day learning events for progress charts."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

from app.db.mongo import get_learning_events_collection
from app.db.learning_repository import upsert_concept_mastery
from app.services.mastery_engine import classify_mastery, update_mastery_score

# Spread activity across ~3–4 weeks so week + month charts look rich
SESSION_PLAN: list[dict[str, Any]] = [
    # days_ago, subject, topic, subTopic, correct, total
    {"days_ago": 28, "subject": "Physics", "topic": "Vectors", "subTopic": "Vector Addition", "correct": 4, "total": 10},
    {"days_ago": 27, "subject": "Chemistry", "topic": "Atomic Structure", "subTopic": "Orbitals", "correct": 7, "total": 10},
    {"days_ago": 25, "subject": "Mathematics", "topic": "Matrices", "subTopic": "Matrix Multiplication", "correct": 6, "total": 10},
    {"days_ago": 24, "subject": "Physics", "topic": "Vectors", "subTopic": "Vector Resolution", "correct": 5, "total": 12},
    {"days_ago": 22, "subject": "Physics", "topic": "Kinematics", "subTopic": "Motion Graphs", "correct": 8, "total": 12},
    {"days_ago": 21, "subject": "Chemistry", "topic": "Chemical Bonding", "subTopic": "Hybridization", "correct": 6, "total": 10},
    {"days_ago": 19, "subject": "Mathematics", "topic": "Determinants", "subTopic": "Properties", "correct": 7, "total": 10},
    {"days_ago": 18, "subject": "Physics", "topic": "Vectors", "subTopic": "Vector Addition", "correct": 7, "total": 12},
    {"days_ago": 16, "subject": "Physics", "topic": "Electrostatics", "subTopic": "Coulomb's Law", "correct": 5, "total": 10},
    {"days_ago": 15, "subject": "Chemistry", "topic": "Atomic Structure", "subTopic": "Quantum Numbers", "correct": 8, "total": 10},
    {"days_ago": 14, "subject": "Mathematics", "topic": "Matrices", "subTopic": "Inverse Matrix", "correct": 6, "total": 10},
    {"days_ago": 13, "subject": "Physics", "topic": "Projectile Motion", "subTopic": "Trajectory", "correct": 4, "total": 10},
    {"days_ago": 12, "subject": "Physics", "topic": "Vectors", "subTopic": "Vector Resolution", "correct": 8, "total": 12},
    {"days_ago": 11, "subject": "Chemistry", "topic": "GOC Basics", "subTopic": "Inductive Effect", "correct": 7, "total": 10},
    {"days_ago": 10, "subject": "Mathematics", "topic": "Limits", "subTopic": "Standard Limits", "correct": 9, "total": 12},
    {"days_ago": 9, "subject": "Physics", "topic": "Electrostatics", "subTopic": "Electric Field", "correct": 6, "total": 10},
    {"days_ago": 8, "subject": "Physics", "topic": "Vectors", "subTopic": "Unit Vector", "correct": 9, "total": 10},
    {"days_ago": 7, "subject": "Chemistry", "topic": "Periodic Table", "subTopic": "Trends", "correct": 8, "total": 10},
    {"days_ago": 6, "subject": "Mathematics", "topic": "Differentiation", "subTopic": "First Principles", "correct": 7, "total": 10},
    {"days_ago": 5, "subject": "Physics", "topic": "Kinematics", "subTopic": "Relative Motion", "correct": 8, "total": 12},
    {"days_ago": 4, "subject": "Physics", "topic": "Projectile Motion", "subTopic": "Vector Resolution", "correct": 7, "total": 10},
    {"days_ago": 3, "subject": "Chemistry", "topic": "Chemical Bonding", "subTopic": "VBT", "correct": 9, "total": 10},
    {"days_ago": 2, "subject": "Mathematics", "topic": "Matrices", "subTopic": "Matrix Multiplication", "correct": 8, "total": 10},
    {"days_ago": 1, "subject": "Physics", "topic": "Vectors", "subTopic": "Vector Addition", "correct": 9, "total": 12},
    {"days_ago": 0, "subject": "Physics", "topic": "Projectile Motion", "subTopic": "Trajectory", "correct": 8, "total": 12},
]


def _build_questions(correct: int, total: int) -> list[dict[str, bool]]:
    outcomes = [True] * correct + [False] * max(0, total - correct)
    return [{"correct": value} for value in outcomes]


def seed_learning_events(student_id: str = "STU001", force: bool = False) -> int:
    """
    Insert demo learning events across the last ~30 days.

    Re-seeds when force=True, or when fewer than 10 demo events exist
    (so week/month charts stay visually rich).
    """
    collection = get_learning_events_collection()
    demo_filter = {"studentId": student_id, "source": "demo_seed"}

    existing = collection.count_documents(demo_filter)
    if existing >= 10 and not force:
        return 0

    collection.delete_many(demo_filter)

    now = datetime.now(timezone.utc)
    mastery_state: dict[str, dict[str, Any]] = {}
    inserted = 0

    for plan in SESSION_PLAN:
        day = now - timedelta(days=int(plan["days_ago"]))
        attempted_at = day.replace(hour=18, minute=30, second=0, microsecond=0)
        correct = int(plan["correct"])
        total = int(plan["total"])
        accuracy = round((correct / total) * 100, 2)
        questions = _build_questions(correct, total)
        concept = plan["subTopic"]

        event = {
            "eventId": f"EVT-DEMO-{uuid4().hex[:8].upper()}",
            "studentId": student_id,
            "subject": plan["subject"],
            "topic": plan["topic"],
            "subTopic": concept,
            "questions": questions,
            "attemptedAt": attempted_at.isoformat().replace("+00:00", "Z"),
            "correctCount": correct,
            "totalQuestions": total,
            "eventAccuracy": accuracy,
            "source": "demo_seed",
        }
        collection.insert_one(event)
        inserted += 1

        # Rebuild concept mastery chronologically
        state = mastery_state.get(concept)
        previous = state["mastery"] if state else None
        history = list(state["history"]) if state else []
        history.extend(q["correct"] for q in questions)
        mastery = update_mastery_score(previous, accuracy)
        classification = classify_mastery(mastery)
        attempts = (state["attempts"] if state else 0) + total
        correct_total = (state["correct"] if state else 0) + correct
        mastery_state[concept] = {
            "mastery": mastery,
            "history": history[-50:],
            "attempts": attempts,
            "correct": correct_total,
            "classification": classification,
            "subject": plan["subject"],
            "topic": plan["topic"],
        }

    for concept, state in mastery_state.items():
        upsert_concept_mastery(
            {
                "studentId": student_id,
                "concept": concept,
                "subject": state["subject"],
                "topic": state["topic"],
                "subTopic": concept,
                "history": state["history"],
                "attempts": state["attempts"],
                "correct": state["correct"],
                "mastery": state["mastery"],
                "classification": state["classification"],
                "lastSessionAccuracy": state["mastery"],
            }
        )

    return inserted
