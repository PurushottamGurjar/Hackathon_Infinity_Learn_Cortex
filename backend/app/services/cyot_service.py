"""Create Your Own Test (CYOT) — LLM-generated quizzes mapped to concepts."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from app.db.mongo import (
    get_cyot_tests_collection,
    get_questions_collection,
)
from app.db.student_repository import get_student_by_id
from app.services.gemini_service import generate_cyot_questions
from app.services.quiz_service import TYPE_META, _public_question, _select_questions
from app.services.student_intelligence import generate_student_profile


# UI catalog: subjects + chapters (aligned with bank + demo subjects)
CYOT_SUBJECT_CHAPTERS: dict[str, list[str]] = {
    "Physics": [
        "Kinematics",
        "Vectors",
        "Projectile Motion",
        "Laws of Motion",
        "Work Energy Power",
        "Circular Motion",
    ],
    "Chemistry": [
        "Atomic Structure",
        "Chemical Bonding",
        "Thermodynamics",
        "Equilibrium",
    ],
    "Mathematics": [
        "Matrices",
        "Determinants",
        "Limits and Derivatives",
        "Probability",
    ],
    "Biology": ["Cell Structure", "Genetics", "Human Physiology"],
    "English": ["Grammar", "Comprehension", "Vocabulary"],
    "Vedic Mathematics": ["Speed Maths", "Squares & Cubes", "Multiplication Tricks"],
}


def list_cyot_meta(student_id: str | None = None) -> dict[str, Any]:
    """Subjects/chapters for the wizard + weak concepts for personalization hints."""
    subjects = []
    for name, chapters in CYOT_SUBJECT_CHAPTERS.items():
        subjects.append({"name": name, "chapters": chapters})

    weak: list[dict[str, Any]] = []
    if student_id:
        profile = generate_student_profile(student_id)
        for item in profile.get("weakConcepts") or []:
            if isinstance(item, dict):
                weak.append(
                    {
                        "concept": item.get("concept"),
                        "mastery": item.get("mastery"),
                        "subject": item.get("subject"),
                    }
                )
            elif isinstance(item, str):
                weak.append({"concept": item, "mastery": None, "subject": None})

    return {
        "subjects": subjects,
        "weakConcepts": weak,
        "durationOptions": [15, 20, 25, 30],
        "questionOptions": [10, 15, 20, 25],
    }


def list_cyot_attempted(student_id: str) -> list[dict[str, Any]]:
    docs = (
        get_cyot_tests_collection()
        .find({"studentId": student_id})
        .sort("createdAt", -1)
        .limit(30)
    )
    out = []
    for doc in docs:
        payload = dict(doc)
        payload.pop("_id", None)
        # never return answer keys in list
        payload.pop("questionIds", None)
        out.append(payload)
    return out


def _normalize_llm_questions(
    raw_questions: list[dict[str, Any]],
    *,
    subjects: list[str],
    chapters: list[str],
    quiz_id: str,
) -> list[dict[str, Any]]:
    default_subject = subjects[0] if subjects else "Physics"
    default_chapter = chapters[0] if chapters else "General"
    chapter_set = {c.strip().lower(): c for c in chapters if c}
    subject_by_chapter = {}
    # Best-effort: map known chapter lists to subjects
    for subj, chs in CYOT_SUBJECT_CHAPTERS.items():
        for ch in chs:
            subject_by_chapter[ch.lower()] = subj

    normalized: list[dict[str, Any]] = []

    for idx, item in enumerate(raw_questions):
        if not isinstance(item, dict):
            continue
        options = item.get("options") or []
        if isinstance(options, dict):
            ordered = [options.get(k) for k in ("A", "B", "C", "D") if options.get(k)]
            options = ordered
        options = [str(o) for o in options if o is not None][:4]
        while len(options) < 4:
            options.append(f"Option {chr(65 + len(options))}")

        correct = str(item.get("correctAnswer") or item.get("answer") or "A").strip().upper()
        if correct not in ("A", "B", "C", "D"):
            for i, opt in enumerate(options):
                if str(opt).strip().lower() == correct.lower():
                    correct = chr(65 + i)
                    break
            else:
                correct = "A"

        qid = f"{quiz_id}-Q{idx + 1:02d}"
        raw_chapter = str(item.get("chapter") or default_chapter).strip()
        # Snap chapter to a selected chapter when possible
        chapter = chapter_set.get(raw_chapter.lower(), raw_chapter)
        if chapter.lower() not in chapter_set and chapters:
            # Round-robin assign to selected chapters so mastery keys stay meaningful
            chapter = chapters[idx % len(chapters)]

        llm_concept = (
            item.get("concept")
            or item.get("topic")
            or chapter
        )
        # Mastery is tracked on the selected CHAPTER so Personalized Learning
        # shows what the student actually practiced (e.g. Work Energy Power),
        # not recycled weak-concept labels from other chapters.
        concept = chapter
        subject = (
            item.get("subject")
            or subject_by_chapter.get(chapter.lower())
            or default_subject
        )

        normalized.append(
            {
                "questionId": qid,
                "subject": subject,
                "chapter": chapter,
                "topic": item.get("topic") or llm_concept,
                "subTopic": item.get("subTopic") or llm_concept,
                "concept": concept,
                "difficulty": item.get("difficulty") or "Medium",
                "question": str(item.get("question") or item.get("stem") or "").strip(),
                "options": options,
                "correctAnswer": correct,
                "source": "cyot_llm",
                "cyotQuizId": quiz_id,
            }
        )

    return [q for q in normalized if q.get("question")]


def _fallback_from_bank(
    chapters: list[str],
    question_count: int,
    quiz_id: str,
) -> list[dict[str, Any]]:
    selected = _select_questions(chapters, question_count)
    out = []
    for idx, doc in enumerate(selected):
        payload = dict(doc)
        payload.pop("_id", None)
        # Remap IDs so CYOT session is unique but keep grading via stored copy
        new_id = f"{quiz_id}-Q{idx + 1:02d}"
        payload["questionId"] = new_id
        payload["source"] = "cyot_bank_fallback"
        payload["cyotQuizId"] = quiz_id
        # Keep original correctAnswer
        out.append(payload)
    return out


def create_cyot_test(
    student_id: str,
    subjects: list[str],
    chapters: list[str],
    duration_minutes: int,
    question_count: int,
) -> dict[str, Any]:
    """
    Generate questions (LLM, prefer weak concepts) → persist → return attempt payload.
    """
    student = get_student_by_id(student_id)
    if student is None:
        return None  # type: ignore[return-value]

    if not subjects:
        raise ValueError("Select at least one subject")
    if not chapters:
        raise ValueError("Select at least one chapter")
    if question_count < 1 or question_count > 25:
        raise ValueError("questionCount must be between 1 and 25")
    if duration_minutes < 5 or duration_minutes > 180:
        raise ValueError("durationMinutes must be between 5 and 180")

    profile = generate_student_profile(student_id)
    weak_names = []
    for item in profile.get("weakConcepts") or []:
        if isinstance(item, dict) and item.get("concept"):
            weak_names.append(item["concept"])
        elif isinstance(item, str):
            weak_names.append(item)

    quiz_id = f"CYOT-{uuid4().hex[:10].upper()}"
    created_at = datetime.now(timezone.utc).isoformat()

    prompt = f"""
You are Infinity Learn Cortex question author for JEE/NEET practice.

Create exactly {question_count} multiple-choice questions as JSON.

Student weak concepts (use for DIFFICULTY / emphasis only — do NOT change the chapter):
{weak_names or ["None listed — use chapter fundamentals"]}

Subjects: {subjects}
Chapters (REQUIRED — every question MUST belong to one of these): {chapters}

Rules:
- Questions MUST be about the selected chapter content (e.g. if chapter is
  "Work Energy Power", ask work/energy/power questions — NOT kinematics).
- Set "chapter" to exactly one of: {chapters}
- Set "concept" to the SAME chapter name (for mastery mapping).
- Put finer topic names in "topic" / "subTopic" (e.g. Kinetic Energy, Power).
- Prefer harder items when a weak concept overlaps the chapter theme.
- 4 options each, one correct answer (A/B/C/D).
- Difficulty mix: Easy / Medium / Hard.
- Questions must be original and exam-relevant.

Return ONLY JSON in this shape:
{{
  "questions": [
    {{
      "subject": "Physics",
      "chapter": "Work Energy Power",
      "concept": "Work Energy Power",
      "topic": "Work by variable force",
      "subTopic": "Work-Energy Theorem",
      "difficulty": "Medium",
      "question": "Question text...",
      "options": ["optA", "optB", "optC", "optD"],
      "correctAnswer": "A"
    }}
  ]
}}
"""

    questions: list[dict[str, Any]] = []
    generation_source = "llm"
    try:
        raw = generate_cyot_questions(prompt)
        raw_list = raw.get("questions") if isinstance(raw, dict) else raw
        if not isinstance(raw_list, list):
            raise ValueError("No questions array")
        questions = _normalize_llm_questions(
            raw_list,
            subjects=subjects,
            chapters=chapters,
            quiz_id=quiz_id,
        )
        if len(questions) < max(1, question_count // 2):
            raise ValueError("Too few usable LLM questions")
        # Trim or pad from bank
        if len(questions) > question_count:
            questions = questions[:question_count]
    except Exception:
        generation_source = "bank_fallback"
        questions = _fallback_from_bank(chapters, question_count, quiz_id)

    if not questions:
        raise ValueError("Could not generate questions for the selected chapters")

    # Persist questions for grading on submit
    q_col = get_questions_collection()
    for q in questions:
        q_col.update_one(
            {"questionId": q["questionId"]},
            {"$set": q},
            upsert=True,
        )

    title = f"CYOT — {', '.join(subjects[:2])}"
    if len(subjects) > 2:
        title += f" +{len(subjects) - 2}"

    concepts = sorted({q.get("concept") for q in questions if q.get("concept")})
    pack = {
        "quizId": quiz_id,
        "type": "cyot",
        "typeLabel": "Create Your Own Test",
        "title": title,
        "subtitle": f"{len(chapters)} chapter(s) · AI generated",
        "studentId": student_id,
        "subjects": subjects,
        "chapters": chapters,
        "subject": subjects[0] if len(subjects) == 1 else "All",
        "chapter": chapters[0] if chapters else None,
        "questionCount": len(questions),
        "durationMinutes": duration_minutes,
        "marks": len(questions) * 4,
        "difficulty": "Adaptive",
        "status": "live",
        "tags": ["CYOT", "LLM"],
        "weakConceptsTargeted": weak_names[:8],
        "conceptsCovered": concepts,
        "questionIds": [q["questionId"] for q in questions],
        "generationSource": generation_source,
        "createdAt": created_at,
    }
    get_cyot_tests_collection().update_one(
        {"quizId": quiz_id},
        {"$set": pack},
        upsert=True,
    )

    # Also register lightly in catalog shape for submit_quiz pack lookup via get_quiz_pack
    # get_quiz_pack only looks at quiz_catalog — extend submit to use cyot collection
    public = [_public_question(q) for q in questions]

    return {
        "quizId": quiz_id,
        "type": "cyot",
        "typeLabel": TYPE_META.get("cyot", {}).get("label", "Create Your Own Test"),
        "title": title,
        "subtitle": pack["subtitle"],
        "subject": pack["subject"],
        "subjects": subjects,
        "chapter": pack["chapter"],
        "chapters": chapters,
        "questionCount": len(public),
        "durationMinutes": duration_minutes,
        "estimatedMinutes": duration_minutes,
        "difficulty": "Adaptive",
        "marks": pack["marks"],
        "status": "live",
        "tags": pack["tags"],
        "conceptsCovered": concepts,
        "weakConceptsTargeted": weak_names[:8],
        "generationSource": generation_source,
        "questions": public,
    }


def get_cyot_pack(quiz_id: str) -> dict[str, Any] | None:
    doc = get_cyot_tests_collection().find_one({"quizId": quiz_id})
    if not doc:
        return None
    payload = dict(doc)
    payload.pop("_id", None)
    return payload


def start_cyot_test(quiz_id: str) -> dict[str, Any] | None:
    pack = get_cyot_pack(quiz_id)
    if not pack:
        return None
    ids = pack.get("questionIds") or []
    docs = list(get_questions_collection().find({"questionId": {"$in": ids}}))
    by_id = {d["questionId"]: d for d in docs}
    ordered = [by_id[i] for i in ids if i in by_id]
    public = [_public_question(d) for d in ordered]
    return {
        "quizId": pack.get("quizId"),
        "type": "cyot",
        "typeLabel": "Create Your Own Test",
        "title": pack.get("title"),
        "subtitle": pack.get("subtitle"),
        "subject": pack.get("subject"),
        "subjects": pack.get("subjects"),
        "chapter": pack.get("chapter"),
        "chapters": pack.get("chapters"),
        "questionCount": len(public),
        "durationMinutes": pack.get("durationMinutes"),
        "estimatedMinutes": pack.get("durationMinutes"),
        "difficulty": pack.get("difficulty"),
        "marks": pack.get("marks"),
        "status": "live",
        "tags": pack.get("tags") or [],
        "conceptsCovered": pack.get("conceptsCovered") or [],
        "weakConceptsTargeted": pack.get("weakConceptsTargeted") or [],
        "questions": public,
    }
