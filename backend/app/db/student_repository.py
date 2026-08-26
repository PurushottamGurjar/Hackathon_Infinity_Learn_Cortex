from datetime import datetime, timezone
from typing import Any

from app.db.mongo import (
    get_knowledge_graph_collection,
    get_quizzes_collection,
    get_roadmaps_collection,
    get_students_collection,
    get_users_collection,
)


def _strip_id(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    if not doc:
        return None
    payload = dict(doc)
    payload.pop("_id", None)
    return payload


def get_student_by_id(student_id: str) -> dict[str, Any] | None:
    return _strip_id(get_students_collection().find_one({"studentId": student_id}))


def list_students() -> list[dict[str, Any]]:
    return [_strip_id(doc) for doc in get_students_collection().find({})]


def next_student_id() -> str:
    """Allocate the next STU### id (e.g. STU002 after STU001)."""
    max_n = 0
    for collection in (get_students_collection(), get_users_collection()):
        for doc in collection.find({}, {"studentId": 1}):
            sid = str(doc.get("studentId") or "")
            if sid.upper().startswith("STU") and sid[3:].isdigit():
                max_n = max(max_n, int(sid[3:]))
    return f"STU{max_n + 1:03d}"


def create_student_profile(
    *,
    student_id: str,
    name: str,
    email: str | None = None,
    phone: str | None = None,
    grade: str = "Class 12",
    stream: str = "JEE",
    target_rank: int = 1000,
    target_exam: str = "JEE Advanced",
    daily_study_hours: int = 2,
) -> dict[str, Any]:
    """Insert a students-collection profile shaped like the STU001 seed."""
    collection = get_students_collection()
    existing = collection.find_one({"studentId": student_id})
    if existing:
        return _strip_id(existing) or {}

    hours = max(1, min(10, int(daily_study_hours or 2)))
    doc: dict[str, Any] = {
        "studentId": student_id,
        "name": name.strip(),
        "grade": grade.strip() or "Class 12",
        "stream": stream.strip() or "JEE",
        "dailyStudyHours": hours,
        "goal": {
            "targetRank": int(target_rank),
            "targetExam": (target_exam or "JEE Advanced").strip(),
        },
        "learningProfile": {
            "learningStyle": "Practice First",
            "bestStudyTime": "19:00-21:00",
            "averageStudyHours": float(hours),
            "consistencyScore": 50,
            "focusScore": 50,
            "confidenceScore": 50,
            "retentionScore": 50,
        },
        "performance": {
            "overallAccuracy": 0,
            "physicsAccuracy": 0,
            "chemistryAccuracy": 0,
            "mathsAccuracy": 0,
            "averageQuizScore": 0,
            "attemptedQuestions": 0,
            "correctQuestions": 0,
            "incorrectQuestions": 0,
        },
        "weakSubjects": [],
        "weakConcepts": [],
        "strongConcepts": [],
        "upcomingClass": {},
        "revisionHistory": [],
        "studyPattern": {
            "preferredSession": "Evening",
            "averageSessionLength": 45,
            "activeDaysLast30": 0,
            "longestStreak": 0,
        },
        "quizHistory": [],
    }
    if email:
        doc["email"] = email.strip().lower()
    if phone:
        doc["phone"] = phone.strip()

    collection.insert_one(doc)
    return _strip_id(collection.find_one({"studentId": student_id})) or doc


def _subject_steps(subject: str, chapters: list[tuple[str, str, int]]) -> list[dict[str, Any]]:
    """Build ordered chapter steps; first Pending, rest Locked/Future."""
    steps: list[dict[str, Any]] = []
    for i, (category, chapter, minutes) in enumerate(chapters, start=1):
        item: dict[str, Any] = {
            "step": i,
            "subject": subject,
            "category": category,
            "chapter": chapter,
            "estimatedTime": minutes,
            "resources": {
                "videoId": f"VID-{subject[:3].upper()}{i:02d}",
                "quizId": f"QZ-{subject[:3].upper()}{i:02d}",
                "notesId": f"NOTE-{subject[:3].upper()}{i:02d}",
            },
        }
        if i == 1:
            item["status"] = "Pending"
            item["priority"] = "High"
        elif i == len(chapters):
            item["status"] = "Future"
        else:
            item["status"] = "Locked"
            prev = chapters[i - 2][1]
            item["unlockCondition"] = f"Complete {prev}"
        steps.append(item)
    return steps


def build_starter_roadmap_steps(stream: str) -> list[dict[str, Any]]:
    stream_key = (stream or "JEE").strip().upper()
    if stream_key == "NEET":
        return (
            _subject_steps(
                "Biology",
                [
                    ("Cell Biology", "Cell Structure", 40),
                    ("Cell Biology", "Biomolecules", 45),
                    ("Genetics", "Mendelian Genetics", 50),
                    ("Human Phys.", "Digestive System", 45),
                ],
            )
            + _subject_steps(
                "Chemistry",
                [
                    ("Physical", "Atomic Structure", 40),
                    ("Physical", "Chemical Bonding", 55),
                    ("Organic", "GOC Basics", 60),
                    ("Inorganic", "Periodic Table", 50),
                ],
            )
            + _subject_steps(
                "Physics",
                [
                    ("Mechanics", "Kinematics", 45),
                    ("Mechanics", "Laws of Motion", 50),
                    ("Mechanics", "Work Energy Power", 55),
                    ("Waves", "Simple Harmonic Motion", 45),
                ],
            )
        )

    # JEE default
    return (
        _subject_steps(
            "Physics",
            [
                ("Mechanics", "Vectors", 45),
                ("Mechanics", "Projectile Motion", 50),
                ("Mechanics", "Circular Motion", 55),
                ("Mechanics", "Work Energy Power", 60),
            ],
        )
        + _subject_steps(
            "Chemistry",
            [
                ("Physical", "Atomic Structure", 40),
                ("Physical", "Chemical Bonding", 55),
                ("Organic", "GOC Basics", 60),
                ("Inorganic", "Periodic Table", 50),
            ],
        )
        + _subject_steps(
            "Mathematics",
            [
                ("Algebra", "Matrices", 35),
                ("Algebra", "Determinants", 40),
                ("Calculus", "Limits", 45),
                ("Calculus", "Differentiation", 55),
            ],
        )
    )


def _student_daily_hours(student: dict[str, Any] | None, fallback: int = 2) -> int:
    if not student:
        return max(1, min(10, int(fallback or 2)))
    profile = student.get("learningProfile") or {}
    raw = student.get("dailyStudyHours")
    if raw is None:
        raw = profile.get("averageStudyHours")
    if raw is None:
        raw = fallback
    try:
        return max(1, min(10, int(round(float(raw)))))
    except (TypeError, ValueError):
        return max(1, min(10, int(fallback or 2)))


def create_starter_roadmap(
    *,
    student_id: str,
    stream: str = "JEE",
    target_rank: int = 1000,
    target_exam: str = "JEE Advanced",
    daily_study_hours: int = 2,
) -> dict[str, Any]:
    """Create a syllabus-based daily roadmap for a newly signed-up student."""
    from app.services.daily_roadmap_service import (
        build_daily_roadmap_document,
        save_roadmap_doc,
    )

    collection = get_roadmaps_collection()
    existing = collection.find_one({"studentId": student_id})
    if existing:
        return _strip_id(existing) or {}

    doc = build_daily_roadmap_document(
        student_id=student_id,
        stream=stream,
        target_rank=target_rank,
        target_exam=target_exam,
        daily_study_hours=daily_study_hours,
    )
    return save_roadmap_doc(doc)


def ensure_student_roadmap(student_id: str) -> dict[str, Any] | None:
    """Return roadmap, creating/rolling the daily syllabus plan as needed."""
    from app.services.daily_roadmap_service import SYLLABUS_VERSION, roll_daily_plan

    existing = get_roadmap_by_student(student_id)
    if existing:
        needs_rebuild = (
            existing.get("planMode") != "daily-syllabus"
            or existing.get("source") != "topic-json"
            or int(existing.get("syllabusVersion") or 0) < SYLLABUS_VERSION
        )
        if needs_rebuild:
            student = get_student_by_id(student_id)
            if not student:
                return existing
            goal = student.get("goal") or {}
            hours = _student_daily_hours(
                student,
                fallback=int(existing.get("dailyStudyHours") or 2),
            )
            get_roadmaps_collection().delete_one({"studentId": student_id})
            return create_starter_roadmap(
                student_id=student_id,
                stream=student.get("stream") or existing.get("stream") or "JEE",
                target_rank=int(goal.get("targetRank") or 1000),
                target_exam=goal.get("targetExam")
                or (existing.get("goal") or {}).get("exam")
                or "JEE Advanced",
                daily_study_hours=hours,
            )
        return roll_daily_plan(existing)

    student = get_student_by_id(student_id)
    if not student:
        return None

    goal = student.get("goal") or {}
    return create_starter_roadmap(
        student_id=student_id,
        stream=student.get("stream") or "JEE",
        target_rank=int(goal.get("targetRank") or 1000),
        target_exam=goal.get("targetExam") or "JEE Advanced",
        daily_study_hours=_student_daily_hours(student),
    )


def get_quizzes_by_student(student_id: str) -> list[dict[str, Any]]:
    docs = get_quizzes_collection().find({"studentId": student_id}).sort("date", 1)
    return [_strip_id(doc) for doc in docs]


def get_knowledge_graph() -> dict[str, Any]:
    """Return knowledge graph as {concept_name: concept_data}."""
    graph: dict[str, Any] = {}
    for doc in get_knowledge_graph_collection().find({}):
        concept = doc.get("concept")
        if not concept:
            continue
        payload = _strip_id(doc) or {}
        payload.pop("concept", None)
        graph[concept] = payload
    return graph


def get_roadmap_by_student(student_id: str) -> dict[str, Any] | None:
    return _strip_id(get_roadmaps_collection().find_one({"studentId": student_id}))


def _norm_label(value: Any) -> str:
    return " ".join(str(value or "").strip().lower().split())


def _status_key(value: Any) -> str:
    return str(value or "").strip().lower()


def complete_roadmap_chapter(
    student_id: str,
    *,
    subject: str,
    chapter: str | None = None,
) -> dict[str, Any]:
    """
    Mark the current roadmap chapter complete and unlock the next locked step.

    Prefer an exact chapter match under the subject; otherwise complete the first
    Pending / in-progress step for that subject.
    """
    collection = get_roadmaps_collection()
    doc = collection.find_one({"studentId": student_id})
    if not doc:
        raise ValueError("Roadmap not found for student")

    steps: list[dict[str, Any]] = list(doc.get("roadmap") or [])
    if not steps:
        raise ValueError("Roadmap has no steps")

    subject_key = _norm_label(subject)
    chapter_key = _norm_label(chapter) if chapter else ""

    def in_subject(step: dict[str, Any]) -> bool:
        return _norm_label(step.get("subject")) == subject_key

    subject_indices = [i for i, s in enumerate(steps) if in_subject(s)]
    if not subject_indices:
        raise ValueError(f"No roadmap steps for subject '{subject}'")

    target_idx: int | None = None
    if chapter_key:
        for i in subject_indices:
            if _norm_label(steps[i].get("chapter")) == chapter_key:
                target_idx = i
                break

    if target_idx is None:
        for i in subject_indices:
            st = _status_key(steps[i].get("status"))
            if st in {"pending", "active", "in_progress"}:
                target_idx = i
                break

    if target_idx is None:
        # All done in subject already — still try to unlock next locked globally
        target_idx = subject_indices[-1]

    completed = dict(steps[target_idx])
    completed["status"] = "Completed"
    completed.pop("unlockCondition", None)
    steps[target_idx] = completed

    unlocked: dict[str, Any] | None = None

    # Prefer next locked/future step within the same subject
    for i in subject_indices:
        if i <= target_idx:
            continue
        st = _status_key(steps[i].get("status"))
        if st in {"locked", "future"}:
            nxt = dict(steps[i])
            nxt["status"] = "Pending"
            nxt["priority"] = "High"
            nxt.pop("unlockCondition", None)
            steps[i] = nxt
            unlocked = nxt
            break

    # Otherwise unlock the next locked step anywhere later in the roadmap
    if unlocked is None:
        for i in range(target_idx + 1, len(steps)):
            st = _status_key(steps[i].get("status"))
            if st in {"locked", "future"}:
                nxt = dict(steps[i])
                nxt["status"] = "Pending"
                nxt["priority"] = "High"
                nxt.pop("unlockCondition", None)
                steps[i] = nxt
                unlocked = nxt
                break

    done_count = sum(
        1 for s in steps if _status_key(s.get("status")) in {"completed", "done", "conquered"}
    )
    overall = int(round((done_count / max(1, len(steps))) * 100))

    next_action = dict(doc.get("nextBestLearningAction") or {})
    if unlocked:
        next_action = {
            "priority": "High",
            "concept": unlocked.get("chapter") or next_action.get("concept"),
            "reason": f"Unlocked after completing {completed.get('chapter')}.",
            "estimatedTime": unlocked.get("estimatedTime") or next_action.get("estimatedTime"),
            "expectedImprovement": next_action.get("expectedImprovement") or 10,
        }

    current_status = dict(doc.get("currentStatus") or {})
    current_status["overallProgress"] = overall

    collection.update_one(
        {"studentId": student_id},
        {
            "$set": {
                "roadmap": steps,
                "nextBestLearningAction": next_action,
                "currentStatus": current_status,
            }
        },
    )

    return {
        "studentId": student_id,
        "completed": {
            "subject": completed.get("subject"),
            "chapter": completed.get("chapter"),
            "step": completed.get("step"),
            "status": completed.get("status"),
        },
        "unlocked": (
            {
                "subject": unlocked.get("subject"),
                "chapter": unlocked.get("chapter"),
                "step": unlocked.get("step"),
                "status": unlocked.get("status"),
            }
            if unlocked
            else None
        ),
        "nextBestLearningAction": next_action,
        "currentStatus": current_status,
    }
