"""Quiz module — weekly / monthly / ILTS / chapter tests as learning signals."""

from __future__ import annotations

import json
import random
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from app.db.mongo import (
    get_questions_collection,
    get_quiz_attempts_collection,
    get_quiz_catalog_collection,
)
from app.db.student_repository import get_student_by_id
from app.services.decision_engine import select_next_learning_action
from app.services.knowledge_graph_service import (
    get_learning_time,
    get_next_concepts,
    get_prerequisites,
    get_resources,
)
from app.services.mastery_engine import (
    _build_profile_snapshot,
    apply_concept_session_outcomes,
)
from app.services.quiz_evaluator import (
    analyze_concepts,
    explain_mistakes,
    grade_answers,
)


LETTER_LABELS = ("A", "B", "C", "D", "E", "F")

TYPE_META = {
    "weekly": {
        "label": "Weekly Quiz",
        "description": "Short weekly checks to stay exam-ready",
    },
    "monthly": {
        "label": "Monthly Exam",
        "description": "Full monthly assessments across chapters",
    },
    "ilts": {
        "label": "ILTS Test Series",
        "description": "Infinity Learn Test Series for JEE mocks",
    },
    "cyot": {
        "label": "Create Your Own Test",
        "description": "Custom AI-generated tests",
    },
}

_CATALOG_FILE = Path(__file__).resolve().parent.parent / "data" / "quiz_catalog.json"


def _public_question(doc: dict[str, Any]) -> dict[str, Any]:
    options = list(doc.get("options") or [])
    labeled = []
    for idx, text in enumerate(options):
        letter = LETTER_LABELS[idx] if idx < len(LETTER_LABELS) else str(idx + 1)
        labeled.append({"key": letter, "text": text})

    return {
        "questionId": doc.get("questionId"),
        "subject": doc.get("subject"),
        "chapter": doc.get("chapter"),
        "topic": doc.get("topic"),
        "subTopic": doc.get("subTopic"),
        "concept": doc.get("concept"),
        "difficulty": doc.get("difficulty"),
        "question": doc.get("question"),
        "options": labeled,
    }


def _load_catalog_docs() -> list[dict[str, Any]]:
    docs = list(get_quiz_catalog_collection().find({}))
    if docs:
        cleaned = []
        for doc in docs:
            payload = dict(doc)
            payload.pop("_id", None)
            cleaned.append(payload)
        return cleaned

    if _CATALOG_FILE.exists():
        with open(_CATALOG_FILE, "r", encoding="utf-8") as file:
            return json.load(file)
    return []


def list_quiz_catalog(quiz_type: str | None = None) -> dict[str, Any]:
    packs = _load_catalog_docs()
    # Chapter practice removed from Quiz module UI
    packs = [p for p in packs if p.get("type") != "chapter"]
    if quiz_type:
        packs = [p for p in packs if p.get("type") == quiz_type]

    type_order = {"weekly": 0, "monthly": 1, "ilts": 2, "cyot": 3}
    status_order = {"live": 0, "upcoming": 1, "ended": 2}

    packs.sort(
        key=lambda p: (
            status_order.get(p.get("status", "upcoming"), 9),
            type_order.get(p.get("type", ""), 9),
            p.get("title") or "",
        )
    )

    counts: dict[str, int] = {}
    for p in packs:
        t = p.get("type") or "other"
        counts[t] = counts.get(t, 0) + 1

    categories = [
        {
            "type": key,
            "label": meta["label"],
            "description": meta["description"],
            "count": counts.get(key, 0),
        }
        for key, meta in TYPE_META.items()
    ]

    return {
        "categories": categories,
        "quizzes": packs,
        "total": len(packs),
    }


def get_quiz_pack(quiz_id: str) -> dict[str, Any] | None:
    doc = get_quiz_catalog_collection().find_one({"quizId": quiz_id})
    if not doc and quiz_id:
        # CYOT packs live in cyot_tests
        from app.services.cyot_service import get_cyot_pack

        cyot = get_cyot_pack(quiz_id)
        if cyot:
            return cyot
        packs = _load_catalog_docs()
        match = next((p for p in packs if p.get("quizId") == quiz_id), None)
        return dict(match) if match else None
    if not doc:
        packs = _load_catalog_docs()
        match = next((p for p in packs if p.get("quizId") == quiz_id), None)
        return dict(match) if match else None
    payload = dict(doc)
    payload.pop("_id", None)
    return payload


def list_quiz_chapters() -> list[dict[str, Any]]:
    pipeline = [
        {
            "$group": {
                "_id": "$chapter",
                "subject": {"$first": "$subject"},
                "concepts": {"$addToSet": "$concept"},
                "questionCount": {"$sum": 1},
            }
        },
        {"$sort": {"_id": 1}},
    ]
    rows = list(get_questions_collection().aggregate(pipeline))
    return [
        {
            "chapter": row["_id"],
            "subject": row.get("subject"),
            "concepts": sorted(c for c in (row.get("concepts") or []) if c),
            "questionCount": row.get("questionCount", 0),
            "estimatedMinutes": 4,
            "difficulty": "Medium",
        }
        for row in rows
        if row.get("_id")
    ]


def _select_questions(chapters: list[str], limit: int) -> list[dict[str, Any]]:
    docs: list[dict[str, Any]] = []
    for chapter in chapters:
        found = list(get_questions_collection().find({"chapter": chapter}))
        if not found:
            found = list(
                get_questions_collection().find(
                    {"chapter": {"$regex": f"^{chapter}$", "$options": "i"}}
                )
            )
        docs.extend(found)

    if not docs:
        return []

    by_id: dict[str, dict[str, Any]] = {}
    for doc in docs:
        qid = doc.get("questionId")
        if qid:
            by_id[qid] = doc
    docs = list(by_id.values())

    by_concept: dict[str, list[dict[str, Any]]] = {}
    for doc in docs:
        concept = doc.get("concept") or "General"
        by_concept.setdefault(concept, []).append(doc)

    selected: list[dict[str, Any]] = []
    concepts = list(by_concept.keys())
    random.shuffle(concepts)

    while len(selected) < min(limit, len(docs)) and by_concept:
        progressed = False
        for concept in list(concepts):
            bucket = by_concept.get(concept) or []
            if not bucket:
                continue
            pick = bucket.pop(random.randrange(len(bucket)))
            selected.append(pick)
            progressed = True
            if len(selected) >= limit:
                break
            if not bucket:
                by_concept.pop(concept, None)
        if not progressed:
            break

    if len(selected) < limit:
        taken = {s.get("questionId") for s in selected}
        remaining = [d for d in docs if d.get("questionId") not in taken]
        random.shuffle(remaining)
        selected.extend(remaining[: limit - len(selected)])

    return selected


def get_quiz_by_chapter(chapter: str, limit: int = 3) -> dict[str, Any] | None:
    chapter = (chapter or "").strip()
    if not chapter:
        return None

    selected = _select_questions([chapter], limit)
    if not selected:
        return None

    public = [_public_question(doc) for doc in selected]
    concepts_covered = sorted({q["concept"] for q in public if q.get("concept")})
    subject = public[0]["subject"] if public else None

    return {
        "quizId": None,
        "type": "chapter",
        "typeLabel": "Chapter Practice",
        "title": f"Chapter Practice — {chapter}",
        "chapter": chapter,
        "subject": subject,
        "questionCount": len(public),
        "durationMinutes": max(3, len(public) + 1),
        "estimatedMinutes": max(3, len(public) + 1),
        "difficulty": "Medium",
        "conceptsCovered": concepts_covered,
        "marks": len(public) * 4,
        "questions": public,
    }


def start_quiz(quiz_id: str) -> dict[str, Any] | None:
    pack = get_quiz_pack(quiz_id)
    if pack is None:
        return None

    if pack.get("status") == "upcoming":
        raise ValueError("This test is not live yet")

    chapters = list(pack.get("chapters") or [])
    if not chapters and pack.get("chapter"):
        chapters = [pack["chapter"]]

    limit = int(pack.get("questionCount") or 3)
    selected = _select_questions(chapters, limit)
    if not selected:
        return None

    public = [_public_question(doc) for doc in selected]
    concepts_covered = sorted({q["concept"] for q in public if q.get("concept")})

    return {
        "quizId": pack.get("quizId"),
        "type": pack.get("type"),
        "typeLabel": TYPE_META.get(pack.get("type", ""), {}).get("label", "Quiz"),
        "title": pack.get("title"),
        "subtitle": pack.get("subtitle"),
        "subject": pack.get("subject"),
        "chapter": pack.get("chapter"),
        "chapters": chapters,
        "questionCount": len(public),
        "durationMinutes": pack.get("durationMinutes") or max(8, len(public) * 2),
        "estimatedMinutes": pack.get("durationMinutes") or max(8, len(public) * 2),
        "difficulty": pack.get("difficulty"),
        "marks": pack.get("marks") or len(public) * 4,
        "status": pack.get("status"),
        "tags": pack.get("tags") or [],
        "conceptsCovered": concepts_covered,
        "questions": public,
    }


def _fetch_questions_map(question_ids: list[str]) -> dict[str, dict[str, Any]]:
    docs = list(
        get_questions_collection().find({"questionId": {"$in": question_ids}})
    )
    result: dict[str, dict[str, Any]] = {}
    for doc in docs:
        payload = dict(doc)
        payload.pop("_id", None)
        result[payload["questionId"]] = payload
    return result


def _build_knowledge_graph_reasoning(
    weak_concepts: list[str],
    strong_concepts: list[str],
    chapter: str | None,
) -> dict[str, Any]:
    prereq_issues: list[dict[str, Any]] = []
    journey: list[dict[str, Any]] = []

    focus_weak = weak_concepts[0] if weak_concepts else None
    seed = focus_weak or chapter or (strong_concepts[0] if strong_concepts else None)
    if seed:
        seen: set[str] = set()
        chain: list[str] = []
        for prereq in reversed(get_prerequisites(seed) or []):
            if prereq not in seen:
                chain.append(prereq)
                seen.add(prereq)
        if seed not in seen:
            chain.append(seed)
            seen.add(seed)
        for nxt in get_next_concepts(seed) or []:
            if nxt not in seen:
                chain.append(nxt)
                seen.add(nxt)

        for name in chain:
            if name in weak_concepts:
                status = "weak"
            elif name in strong_concepts:
                status = "strong"
            elif focus_weak and name in (get_next_concepts(focus_weak) or []):
                status = "locked"
            elif name == seed and name not in weak_concepts:
                status = "focus"
            else:
                status = "pending"
            journey.append({"concept": name, "status": status})

    for weak in weak_concepts:
        blocked = get_next_concepts(weak) or []
        if blocked:
            prereq_issues.append(
                {
                    "weakPrerequisite": weak,
                    "blockedConcepts": blocked,
                    "message": (
                        f"The student may struggle in future {blocked[0]} lessons "
                        f"because the prerequisite ({weak}) is weak."
                    ),
                }
            )

    for strong in strong_concepts:
        for prereq in get_prerequisites(strong) or []:
            if prereq in weak_concepts:
                prereq_issues.append(
                    {
                        "weakPrerequisite": prereq,
                        "blockedConcepts": [strong],
                        "message": (
                            f"{strong} performance may be fragile — "
                            f"prerequisite {prereq} is weak."
                        ),
                    }
                )

    if prereq_issues:
        root_cause = "Weak prerequisite detected."
    elif weak_concepts:
        root_cause = f"Concept gaps in {', '.join(weak_concepts)}."
    else:
        root_cause = "No critical gaps detected in this test."

    return {
        "journey": journey,
        "prerequisiteIssues": prereq_issues,
        "rootCause": root_cause,
        "shouldChangeRoadmap": bool(weak_concepts),
        "shouldRecommendLectures": bool(weak_concepts),
        "hasPrerequisiteProblem": bool(prereq_issues),
    }


def _estimate_rank_impact(weak_concepts: list[str], subject: str | None) -> dict[str, Any]:
    if not weak_concepts:
        return {
            "fixing": None,
            "mechanicsAccuracyDelta": 0,
            "expectedMarksDelta": 0,
            "airHint": "Maintain current trajectory",
            "summary": "No major weak concepts to fix from this test.",
        }

    n = len(weak_concepts)
    accuracy_delta = min(12, 4 + n * 2)
    marks_delta = min(15, 6 + n * 2)
    return {
        "fixing": weak_concepts[0],
        "mechanicsAccuracyDelta": accuracy_delta,
        "expectedMarksDelta": marks_delta,
        "airHint": "Closer to AIR <1000",
        "summary": (
            f"Fixing {weak_concepts[0]} could lift "
            f"{subject or 'subject'} accuracy by ~{accuracy_delta}% "
            f"(~+{marks_delta} marks)."
        ),
    }


def _what_changed(
    before: dict[str, Any],
    after: dict[str, Any],
    weak_added: list[str],
    recommendation: dict[str, Any],
    rank_impact: dict[str, Any],
    subject: str,
) -> dict[str, Any]:
    conf_before = before.get("confidenceScore") or before.get("confidence") or 0
    conf_after = after.get("confidenceScore") or after.get("confidence") or 0

    return {
        "title": "Your learning profile was updated from this test",
        "changes": [
            {
                "label": f"{subject} Confidence",
                "from": conf_before,
                "to": conf_after,
                "display": f"{conf_before}% → {conf_after}%",
            },
            {
                "label": "Weak Concepts",
                "detail": (
                    f"{', '.join(weak_added)} Added"
                    if weak_added
                    else "No new weak concepts"
                ),
            },
            {
                "label": "Roadmap Updated",
                "detail": "Today's Focus Changed"
                if recommendation.get("action")
                else "Roadmap stable",
            },
            {
                "label": "Recommended Lecture Updated",
                "detail": recommendation.get("watch")
                or recommendation.get("action", "—"),
            },
            {
                "label": "Estimated Rank Impact",
                "detail": (
                    f"+{rank_impact.get('expectedMarksDelta', 0)} Marks"
                    if rank_impact.get("expectedMarksDelta")
                    else "Stable"
                ),
            },
        ],
    }


def submit_quiz(
    student_id: str,
    answers: list[dict[str, Any]],
    quiz_id: str | None = None,
    quiz_type: str | None = None,
) -> dict[str, Any] | None:
    student = get_student_by_id(student_id)
    if student is None:
        return None

    if not answers:
        raise ValueError("answers must not be empty")

    pack = get_quiz_pack(quiz_id) if quiz_id else None
    question_ids = [a.get("questionId") for a in answers if a.get("questionId")]
    questions_map = _fetch_questions_map(question_ids)

    graded = grade_answers(questions_map, answers)
    analysis = analyze_concepts(graded)
    mistakes = explain_mistakes(graded)

    attempted_at = datetime.now(timezone.utc).isoformat()
    attempt_id = f"QA-{uuid4().hex[:10].upper()}"

    subjects = {g.get("subject") for g in graded if g.get("subject")}
    chapters = {g.get("chapter") for g in graded if g.get("chapter")}
    subject = (
        (pack.get("subject") if pack and pack.get("subject") != "All" else None)
        or next(iter(subjects), "Physics")
    )
    chapter = (pack.get("chapter") if pack else None) or next(iter(chapters), None)
    resolved_type = quiz_type or (pack.get("type") if pack else "chapter")

    correct_count = sum(1 for g in graded if g.get("correct"))
    total = len(graded)
    score_pct = round((correct_count / total) * 100, 2) if total else 0.0
    marks_total = (pack.get("marks") if pack else None) or total * 4
    marks_scored = round((correct_count / total) * marks_total, 1) if total else 0

    attempt_doc = {
        "attemptId": attempt_id,
        "quizId": quiz_id,
        "quizType": resolved_type,
        "quizTitle": pack.get("title") if pack else None,
        "studentId": student_id,
        "subject": subject,
        "chapter": chapter,
        "attemptedAt": attempted_at,
        "answers": [
            {
                "questionId": g.get("questionId"),
                "concept": g.get("concept"),
                "correct": bool(g.get("correct")),
                "selectedAnswer": g.get("selectedAnswer"),
            }
            for g in graded
        ],
        "correctCount": correct_count,
        "totalQuestions": total,
        "scorePercent": score_pct,
        "marksScored": marks_scored,
        "marksTotal": marks_total,
        "weakConcepts": analysis["weakConcepts"],
        "strongConcepts": analysis["strongConcepts"],
    }
    get_quiz_attempts_collection().insert_one(dict(attempt_doc))

    before = _build_profile_snapshot(student_id)

    outcomes_by_concept: dict[str, list[bool]] = {}
    meta_by_concept: dict[str, dict[str, Any]] = {}
    for g in graded:
        concept = g.get("concept")
        if not concept:
            continue
        outcomes_by_concept.setdefault(concept, []).append(bool(g.get("correct")))
        meta_by_concept[concept] = {
            "subject": g.get("subject") or subject,
            "topic": g.get("topic") or concept,
            "subTopic": g.get("subTopic"),
        }

    updated_concepts = apply_concept_session_outcomes(
        student_id=student_id,
        outcomes_by_concept=outcomes_by_concept,
        meta_by_concept=meta_by_concept,
        attempted_at=attempted_at,
    )

    after = _build_profile_snapshot(student_id)

    from app.db.learning_repository import update_student_mastery_profile

    update_student_mastery_profile(
        student_id,
        {
            **after,
            "retentionScore": 90,
            "lastRevisionDate": attempted_at[:10],
            "lastLearningEventAt": attempted_at,
            "lastLearningTopic": chapter or subject,
            "lastQuizAttemptId": attempt_id,
            "lastQuizId": quiz_id,
            "lastQuizType": resolved_type,
        },
    )

    kg = _build_knowledge_graph_reasoning(
        weak_concepts=analysis["weakConcepts"],
        strong_concepts=analysis["strongConcepts"],
        chapter=chapter,
    )

    decision = select_next_learning_action(student_id)
    focus_concept = (
        analysis["weakConcepts"][0]
        if analysis["weakConcepts"]
        else decision.get("action", "").replace("Revise ", "")
    )
    estimated_time = get_learning_time(focus_concept) or decision.get("estimatedTime") or 25
    resources = get_resources(focus_concept) if focus_concept else {}

    why_bullets: list[str] = []
    if kg.get("hasPrerequisiteProblem"):
        why_bullets.append("Weak prerequisite")
    if analysis["weakConcepts"]:
        why_bullets.append("Required for upcoming topics")
    why_bullets.append(f"Improves {subject} score")

    recommendation = {
        "todaysFocus": f"Revise {focus_concept}" if focus_concept else decision.get("action"),
        "action": f"Revise {focus_concept}" if focus_concept else decision.get("action"),
        "concept": focus_concept,
        "estimatedTime": int(estimated_time),
        "priority": decision.get("priority", "High"),
        "why": why_bullets,
        "reason": decision.get("reason"),
        "watch": f"{focus_concept} Fundamentals" if focus_concept else None,
        "resources": resources if isinstance(resources, dict) else {},
    }

    update_student_mastery_profile(
        student_id,
        {
            "todaysFocus": recommendation["todaysFocus"],
            "roadmapSignal": {
                "source": "quiz",
                "quizId": quiz_id,
                "quizType": resolved_type,
                "attemptId": attempt_id,
                "weakConcepts": analysis["weakConcepts"],
                "updatedAt": attempted_at,
            },
        },
    )

    rank_impact = _estimate_rank_impact(analysis["weakConcepts"], subject)

    before_weak = {
        c["concept"] if isinstance(c, dict) else c
        for c in (before.get("weakConcepts") or [])
    }
    weak_added = [c for c in analysis["weakConcepts"] if c not in before_weak]

    what_changed = _what_changed(
        before=before,
        after=after,
        weak_added=weak_added,
        recommendation=recommendation,
        rank_impact=rank_impact,
        subject=subject,
    )

    confidence_meter = [
        {
            "subject": subject,
            "confidence": after.get("confidenceScore", 0),
        }
    ]

    similar_mistakes = [
        {
            "detected": (m.get("subTopics") or [m["concept"]])[0],
            "repeated": m["incorrectCount"],
            "suggestedLecture": f"Common Mistakes in {m['concept']}",
            "concept": m["concept"],
        }
        for m in mistakes
    ]

    weak_cards = []
    for concept in analysis["weakConcepts"]:
        mastery = (after.get("conceptMastery") or {}).get(concept)
        if mastery is None:
            match = next(
                (u for u in updated_concepts if u["concept"] == concept),
                None,
            )
            mastery = match["mastery"] if match else 0
        weak_cards.append(
            {
                "concept": concept,
                "mastery": mastery,
                "aiConfidence": 91,
                "actions": ["Watch Lecture", "Solve Practice"],
            }
        )

    return {
        "success": True,
        "attemptId": attempt_id,
        "quizId": quiz_id,
        "quizType": resolved_type,
        "quizTitle": pack.get("title") if pack else None,
        "typeLabel": TYPE_META.get(resolved_type, {}).get("label", "Quiz"),
        "studentId": student_id,
        "subject": subject,
        "chapter": chapter,
        "attemptedAt": attempted_at,
        "summary": {
            "correctCount": correct_count,
            "totalQuestions": total,
            "scorePercent": score_pct,
            "marksScored": marks_scored,
            "marksTotal": marks_total,
            "questionsCompleted": total,
        },
        "conceptAnalysis": analysis,
        "mistakes": mistakes,
        "rootCause": kg.get("rootCause"),
        "knowledgeGraph": kg,
        "updatedConcepts": updated_concepts,
        "profile": {
            "overallAccuracy": after["overallAccuracy"],
            "confidence": after["confidenceScore"],
            "weakConcepts": [
                c["concept"] if isinstance(c, dict) else c
                for c in after.get("weakConcepts", [])
            ],
            "strongConcepts": after.get("strongConcepts", []),
            "conceptMastery": after.get("conceptMastery", {}),
        },
        "recommendation": recommendation,
        "learningJourney": kg.get("journey", []),
        "weakConceptCards": weak_cards,
        "confidenceMeter": confidence_meter,
        "similarMistakes": similar_mistakes,
        "estimatedRankImpact": rank_impact,
        "whatChanged": what_changed,
        "answers": graded,
    }
