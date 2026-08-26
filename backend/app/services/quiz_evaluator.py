"""Quiz evaluation — concept accuracy from graded answers."""

from __future__ import annotations

from collections import defaultdict
from typing import Any


def grade_answers(
    questions_by_id: dict[str, dict[str, Any]],
    answers: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """
    Grade each submitted answer against the question bank.

    Returns graded rows with questionId, concept, correct, selectedAnswer, correctAnswer.
    """
    graded: list[dict[str, Any]] = []

    for answer in answers:
        question_id = answer.get("questionId")
        selected = (answer.get("selectedAnswer") or "").strip().upper()
        question = questions_by_id.get(question_id)

        if question is None:
            graded.append(
                {
                    "questionId": question_id,
                    "concept": None,
                    "correct": False,
                    "selectedAnswer": selected,
                    "correctAnswer": None,
                    "error": "Question not found",
                }
            )
            continue

        correct_letter = str(question.get("correctAnswer") or "").strip().upper()
        is_correct = selected == correct_letter and bool(correct_letter)

        graded.append(
            {
                "questionId": question_id,
                "concept": question.get("concept"),
                "subject": question.get("subject"),
                "chapter": question.get("chapter"),
                "topic": question.get("topic"),
                "subTopic": question.get("subTopic"),
                "difficulty": question.get("difficulty"),
                "correct": is_correct,
                "selectedAnswer": selected,
                "correctAnswer": correct_letter,
            }
        )

    return graded


def analyze_concepts(graded: list[dict[str, Any]]) -> dict[str, Any]:
    """Aggregate per-concept accuracy and classify weak vs strong for this quiz."""
    stats: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"attempted": 0, "correct": 0}
    )

    for row in graded:
        concept = row.get("concept")
        if not concept:
            continue
        stats[concept]["attempted"] += 1
        if row.get("correct"):
            stats[concept]["correct"] += 1

    concept_accuracy: list[dict[str, Any]] = []
    weak_concepts: list[str] = []
    strong_concepts: list[str] = []

    for concept, counts in stats.items():
        attempted = counts["attempted"]
        correct = counts["correct"]
        accuracy = round((correct / attempted) * 100, 2) if attempted else 0.0
        entry = {
            "concept": concept,
            "attempted": attempted,
            "correct": correct,
            "accuracy": accuracy,
        }
        concept_accuracy.append(entry)

        # Session signal: <50% weak, >=80% strong, else neither for this quiz
        if accuracy < 50:
            weak_concepts.append(concept)
        elif accuracy >= 80:
            strong_concepts.append(concept)

    concept_accuracy.sort(key=lambda item: item["accuracy"])

    return {
        "conceptAccuracy": concept_accuracy,
        "weakConcepts": weak_concepts,
        "strongConcepts": strong_concepts,
    }


def explain_mistakes(graded: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Human-readable mistake reasons grouped by concept."""
    wrong_by_concept: dict[str, list[dict[str, Any]]] = defaultdict(list)

    for row in graded:
        if row.get("correct") or not row.get("concept"):
            continue
        wrong_by_concept[row["concept"]].append(row)

    explanations: list[dict[str, Any]] = []
    for concept, rows in wrong_by_concept.items():
        subtopics = sorted(
            {
                r.get("subTopic") or r.get("topic") or concept
                for r in rows
            }
        )
        explanations.append(
            {
                "concept": concept,
                "incorrectCount": len(rows),
                "reason": (
                    f"Incorrect {subtopics[0].lower()} in {len(rows)} question"
                    f"{'s' if len(rows) != 1 else ''}."
                ),
                "subTopics": subtopics,
            }
        )

    return explanations
