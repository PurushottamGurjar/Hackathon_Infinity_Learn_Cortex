"""Assemble Personalized Learning coach UI payload from intelligence + plan data.

Only student-specific mastery, quizzes, roadmap, and goals are used.
No STU001 demo fillers (fake 55%/68%/81%, Vector Addition mistakes, etc.).
"""

from __future__ import annotations

from collections import Counter
from datetime import date, datetime
from typing import Any

from app.db.student_repository import (
    get_quizzes_by_student,
    get_roadmap_by_student,
    get_student_by_id,
)
from app.services.decision_engine import generate_recommendation
from app.services.knowledge_graph_service import get_learning_time, get_prerequisites
from app.services.student_intelligence import generate_student_profile


def _days_since(raw: str | None) -> int | None:
    if not raw:
        return None
    try:
        day = datetime.fromisoformat(str(raw).replace("Z", "")).date()
    except ValueError:
        try:
            day = date.fromisoformat(str(raw)[:10])
        except ValueError:
            return None
    return max(0, (date.today() - day).days)


def _mastery(concept: dict[str, Any]) -> float:
    return float(concept.get("mastery", concept.get("accuracy", 0)) or 0)


def _tone(score: float) -> str:
    if score >= 70:
        return "good"
    if score >= 50:
        return "warn"
    return "risk"


def _as_int(value: Any, default: int | None = None) -> int | None:
    if value is None:
        return default
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


SUBJECT_ORDER = ("Physics", "Chemistry", "Mathematics")
SUBJECT_ORDER_NEET = ("Physics", "Chemistry", "Biology")


def _subject_order_for_student(student: dict[str, Any] | None) -> tuple[str, ...]:
    from app.services.daily_roadmap_service import resolve_stream_key

    goal = (student or {}).get("goal") or {}
    stream = (
        (student or {}).get("stream")
        or (student or {}).get("course")
        or goal.get("targetExam")
        or goal.get("exam")
        or "JEE"
    )
    key = resolve_stream_key(stream)
    if key == "NEET":
        return SUBJECT_ORDER_NEET
    return SUBJECT_ORDER

_CONCEPT_SUBJECT_HINTS = {
    "vector": "Physics",
    "kinematics": "Physics",
    "projectile": "Physics",
    "electrostat": "Physics",
    "motion": "Physics",
    "rotation": "Physics",
    "work": "Physics",
    "energy": "Physics",
    "power": "Physics",
    "circular": "Physics",
    "newton": "Physics",
    "force": "Physics",
    "atomic": "Chemistry",
    "bond": "Chemistry",
    "goc": "Chemistry",
    "periodic": "Chemistry",
    "organic": "Chemistry",
    "thermo": "Chemistry",
    "equilib": "Chemistry",
    "matrix": "Mathematics",
    "matrices": "Mathematics",
    "determinant": "Mathematics",
    "limit": "Mathematics",
    "differentiat": "Mathematics",
    "calculus": "Mathematics",
    "probabilit": "Mathematics",
    "cell": "Biology",
    "tissue": "Biology",
    "genetics": "Biology",
    "ecology": "Biology",
    "photosynth": "Biology",
    "respiration": "Biology",
    "reproduction": "Biology",
    "biomolecule": "Biology",
    "digestion": "Biology",
    "circulat": "Biology",
    "nervous": "Biology",
    "hormone": "Biology",
    "enzyme": "Biology",
    "mitosis": "Biology",
    "meiosis": "Biology",
}


def _days_since(raw: str | None) -> int | None:
    if not raw:
        return None
    try:
        day = datetime.fromisoformat(str(raw).replace("Z", "")).date()
    except ValueError:
        try:
            day = date.fromisoformat(str(raw)[:10])
        except ValueError:
            return None
    return max(0, (date.today() - day).days)


def _mastery(concept: dict[str, Any]) -> float:
    return float(concept.get("mastery", concept.get("accuracy", 0)) or 0)


def _tone(score: float) -> str:
    if score >= 70:
        return "good"
    if score >= 50:
        return "warn"
    return "risk"


def _as_int(value: Any, default: int | None = None) -> int | None:
    if value is None:
        return default
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _normalize_subject(subject: str | None) -> str:
    subj = str(subject or "Physics").strip()
    if subj in {"Maths", "Math"}:
        return "Mathematics"
    if subj == "Bio":
        return "Biology"
    return subj


def _infer_subject(
    concept: str,
    quizzes: list[dict[str, Any]],
    roadmap_steps: list[dict[str, Any]],
) -> str:
    name = str(concept or "").lower()
    for quiz in quizzes:
        for c in quiz.get("concepts") or []:
            if str(c).lower() == name and quiz.get("subject"):
                return _normalize_subject(str(quiz["subject"]))
        if str(quiz.get("chapter") or "").lower() == name and quiz.get("subject"):
            return _normalize_subject(str(quiz["subject"]))
    for step in roadmap_steps:
        if str(step.get("chapter") or "").lower() == name and step.get("subject"):
            return _normalize_subject(str(step["subject"]))
    for hint, subject in _CONCEPT_SUBJECT_HINTS.items():
        if hint in name:
            return subject
    return "Physics"


def _first_pending_step(roadmap_steps: list[dict[str, Any]]) -> dict[str, Any] | None:
    for step in roadmap_steps:
        status = str(step.get("status") or "").lower()
        if status in {"pending", "active", "in_progress"}:
            return step
    return roadmap_steps[0] if roadmap_steps else None


def _lecture_from_concept(concept: str, mastery: float, subject: str) -> dict[str, Any]:
    score = round(mastery)
    return {
        "concept": concept,
        "mastery": score,
        "title": f"Introduction to {concept}",
        "durationMins": int(get_learning_time(concept) or 30),
        "reason": (
            f"Mastery at {score}% — repeated gaps in recent practice"
            if score < 55
            else f"Accuracy below target ({score}%)"
        ),
        "cta": "Improve Mastery",
        "subject": subject,
    }


def _build_weak_lectures(
    weak: list[dict[str, Any]],
    quizzes: list[dict[str, Any]],
    roadmap_steps: list[dict[str, Any]],
    subject_order: tuple[str, ...] = SUBJECT_ORDER,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Only real weak concepts / low quiz chapters — never invent STU001 fillers."""
    lectures: list[dict[str, Any]] = []
    seen: set[str] = set()

    for item in weak:
        concept = str(item.get("concept") or "").strip()
        if not concept:
            continue
        key = concept.lower()
        if key in seen:
            continue
        seen.add(key)
        subject = _normalize_subject(
            item.get("subject") or _infer_subject(concept, quizzes, roadmap_steps)
        )
        lectures.append(_lecture_from_concept(concept, _mastery(item), subject))

    for quiz in quizzes:
        accuracy = float(quiz.get("accuracy") or quiz.get("score") or 100)
        if accuracy >= 60:
            continue
        subject = _normalize_subject(quiz.get("subject") or "Physics")
        for concept in quiz.get("concepts") or [quiz.get("chapter")]:
            if not concept:
                continue
            key = str(concept).lower()
            if key in seen:
                continue
            seen.add(key)
            lectures.append(_lecture_from_concept(str(concept), accuracy, subject))

    by_subject: dict[str, list[dict[str, Any]]] = {s: [] for s in subject_order}
    for lec in lectures:
        subj = _normalize_subject(lec.get("subject"))
        lec["subject"] = subj
        by_subject.setdefault(subj, []).append(lec)

    grouped = [
        {"subject": subject, "lectures": by_subject.get(subject) or []}
        for subject in subject_order
    ]
    return lectures, grouped


def _build_prerequisite_recoveries(
    roadmap_steps: list[dict[str, Any]],
    weak: list[dict[str, Any]],
    live_topic: str | None,
    subject_order: tuple[str, ...] = SUBJECT_ORDER,
) -> tuple[dict[str, Any] | None, list[dict[str, Any]]]:
    """Recovery cards only when a prerequisite concept is actually weak."""
    weak_names = {str(w.get("concept")) for w in weak if w.get("concept")}
    if not weak_names:
        return None, []

    by_subject: dict[str, list[dict[str, Any]]] = {s: [] for s in subject_order}
    for step in roadmap_steps:
        subject = _normalize_subject(step.get("subject"))
        by_subject.setdefault(subject, []).append(step)

    items: list[dict[str, Any]] = []
    for subject in subject_order:
        steps = by_subject.get(subject) or []
        if len(steps) < 2:
            continue

        prereq_step = None
        current_step = None
        for i, step in enumerate(steps):
            chapter = str(step.get("chapter") or "")
            if chapter in weak_names and i + 1 < len(steps):
                prereq_step = step
                current_step = steps[i + 1]
                break

        # Weak concept may not be on roadmap — still suggest recovery vs live/next topic
        if prereq_step is None:
            weak_in_subject = [
                w
                for w in weak
                if _normalize_subject(
                    w.get("subject")
                    or _infer_subject(str(w.get("concept")), [], steps)
                )
                == subject
            ]
            if not weak_in_subject:
                continue
            recover = str(weak_in_subject[0].get("concept"))
            current = live_topic if subject == "Physics" and live_topic else (
                str(steps[1].get("chapter")) if len(steps) > 1 else "next chapter"
            )
            items.append(
                {
                    "subject": subject,
                    "priority": "high",
                    "currentTopic": current,
                    "prerequisite": recover,
                    "reason": f"{current} depends on {recover}.",
                    "estimatedTime": int(get_learning_time(recover) or 30),
                    "cta": "Recover Foundation",
                    "why": [
                        f"{recover} is currently weak for you in {subject}.",
                        f"Strengthen it before moving into {current}.",
                        "Recovering foundations reduces confusion later.",
                    ],
                }
            )
            continue

        recover = str(prereq_step.get("chapter") or "Foundation")
        current = str(current_step.get("chapter") or live_topic or "next chapter")
        items.append(
            {
                "subject": subject,
                "priority": "high",
                "currentTopic": current,
                "prerequisite": recover,
                "reason": f"{current} depends on {recover}.",
                "estimatedTime": int(
                    get_learning_time(recover)
                    or prereq_step.get("estimatedTime")
                    or 18
                ),
                "cta": "Recover Foundation",
                "why": [
                    f"You are heading into {current} ({subject}).",
                    f"{recover} is a required prerequisite and currently weak.",
                    "Recovering it first reduces confusion in the next chapter.",
                ],
            }
        )

    if items and live_topic:
        live_prereqs = get_prerequisites(live_topic) or []
        blocked = [p for p in live_prereqs if p in weak_names]
        if blocked:
            for item in items:
                if item["subject"] == "Physics":
                    item["currentTopic"] = live_topic
                    item["prerequisite"] = blocked[0]
                    item["reason"] = f"{live_topic} depends on {blocked[0]}."
                    item["estimatedTime"] = int(get_learning_time(blocked[0]) or 18)
                    item["why"] = [
                        f"You are heading into {live_topic}.",
                        f"{blocked[0]} is a required prerequisite and currently weak.",
                        "Recovering it first reduces confusion in the live class.",
                    ]
                    break

    return (items[0] if items else None), items


def _mistake_summary(
    quizzes: list[dict[str, Any]],
    mastery_docs_history: list[dict[str, Any]] | None = None,
) -> dict[str, Any] | None:
    concept_hits: Counter[str] = Counter()
    reason_hits: Counter[str] = Counter()
    quiz_count_by_concept: Counter[str] = Counter()

    for quiz in quizzes:
        seen = set()
        for mistake in quiz.get("mistakes") or []:
            concept = mistake.get("concept") or "Concept"
            reason = mistake.get("reason") or "Conceptual Error"
            concept_hits[concept] += 1
            reason_hits[reason] += 1
            if concept not in seen:
                quiz_count_by_concept[concept] += 1
                seen.add(concept)

    # Derive from mastery wrong-history when quizzes have no mistake objects
    if not concept_hits and mastery_docs_history:
        for doc in mastery_docs_history:
            history = doc.get("history") or []
            wrong = sum(1 for h in history if h is False)
            if wrong <= 0:
                continue
            concept = str(doc.get("concept") or "Concept")
            concept_hits[concept] += wrong
            quiz_count_by_concept[concept] += 1
            reason_hits["Incorrect answers in recent practice"] += wrong

    if not concept_hits:
        return None

    top_concept, count = concept_hits.most_common(1)[0]
    top_reason = reason_hits.most_common(1)[0][0]
    return {
        "concept": top_concept,
        "mistakeCount": count,
        "quizCount": quiz_count_by_concept[top_concept],
        "reason": top_reason,
        "lectureTitle": f"Common Mistakes in {top_concept}",
        "durationMins": 15,
        "cta": "Fix Mistakes",
        "why": [
            f"You missed {count} questions on {top_concept}.",
            f"Most common error pattern: {top_reason}.",
            "A short corrective lecture targets this misconception.",
        ],
    }


def _build_smart_revision(
    *,
    weak: list[dict[str, Any]],
    focus_concept: str,
    focus_subject: str,
    focus_time: int,
    student: dict[str, Any],
    quizzes: list[dict[str, Any]],
    profile: dict[str, Any],
) -> dict[str, Any] | None:
    """Build Smart Revision card from weak/focus concept — always when practice exists."""
    revise_src = weak[0] if weak else {}
    revise_concept = str(revise_src.get("concept") or focus_concept or "").strip()
    if not revise_concept:
        return None

    subject = _normalize_subject(
        revise_src.get("subject")
        or focus_subject
        or _infer_subject(revise_concept, quizzes, [])
    )
    mastery = _mastery(revise_src) if revise_src else float(
        (profile.get("conceptMastery") or {}).get(revise_concept) or 50
    )

    last_rev = (
        revise_src.get("lastRevision")
        or revise_src.get("lastRevisionDate")
        or revise_src.get("updatedAt")
        or next(
            (
                r.get("date")
                for r in (student.get("revisionHistory") or [])
                if r.get("chapter") == revise_concept
            ),
            None,
        )
        or next(
            (
                q.get("date")
                for q in quizzes
                if str(q.get("chapter") or "") == revise_concept and q.get("date")
            ),
            None,
        )
        or student.get("lastRevisionDate")
    )
    days = _days_since(str(last_rev) if last_rev else None)
    if days is None:
        # Estimate spaced-repetition gap from mastery when no revision date exists
        days = max(3, min(21, int(28 - mastery / 4)))

    retention = _as_int(revise_src.get("retention"), None)
    if retention is None:
        retention = _as_int(revise_src.get("retentionScore"), None)
    if retention is None:
        retention = _as_int(profile.get("retentionScore"), None)
    if retention is None:
        retention = max(20, min(85, int(mastery * 0.85)))

    duration = max(10, min(20, round(focus_time * 0.5)))
    return {
        "concept": revise_concept,
        "subject": subject,
        "lastRevisedDays": days,
        "retention": retention,
        "recommendation": f"Quick {duration}-minute revision",
        "durationMins": duration,
        "cta": "Revise Now",
        "why": [
            f"Last revised {days} days ago.",
            f"Retention is only {retention}%.",
            "A short spaced-repetition session restores recall.",
        ],
    }


def _build_journey(
    roadmap_steps: list[dict[str, Any]],
    weak_names: set[str],
    focus_concept: str,
) -> list[dict[str, Any]]:
    """Journey from this student's roadmap — never hardcode Vectors/Kinematics."""
    preferred = [s for s in roadmap_steps if _normalize_subject(s.get("subject")) == "Physics"]
    steps = preferred or roadmap_steps
    if not steps:
        return [
            {
                "concept": focus_concept or "Getting started",
                "status": "ready",
                "label": "Ready to begin",
            }
        ]

    journey: list[dict[str, Any]] = []
    for step in steps[:3]:
        chapter = str(step.get("chapter") or "Topic")
        status_raw = str(step.get("status") or "").lower()
        if chapter in weak_names:
            journey.append(
                {"concept": chapter, "status": "weak", "label": "Needs attention"}
            )
        elif status_raw in {"pending", "active", "in_progress"}:
            journey.append(
                {"concept": chapter, "status": "ready", "label": "Up next"}
            )
        elif status_raw in {"completed", "done"}:
            journey.append(
                {"concept": chapter, "status": "ready", "label": "Completed"}
            )
        else:
            journey.append(
                {
                    "concept": chapter,
                    "status": "locked",
                    "label": step.get("unlockCondition") or "Depends on earlier concepts",
                }
            )
    return journey


def _subject_score(
    subject: str,
    subject_acc: dict[str, Any],
    perf: dict[str, Any],
) -> int:
    if subject in subject_acc:
        return int(subject_acc[subject])
    if subject == "Mathematics" and "Maths" in subject_acc:
        return int(subject_acc["Maths"])
    if subject == "Biology" and "Bio" in subject_acc:
        return int(subject_acc["Bio"])

    perf_keys = {
        "Physics": "physicsAccuracy",
        "Chemistry": "chemistryAccuracy",
        "Mathematics": "mathsAccuracy",
        "Biology": "biologyAccuracy",
    }
    key = perf_keys.get(subject)
    if key and perf.get(key):
        return int(perf[key])
    return 0


def _confidence_meter(
    profile: dict[str, Any],
    student: dict[str, Any],
    has_signals: bool = False,
    subject_order: tuple[str, ...] | None = None,
) -> list[dict[str, Any]]:
    """Subject confidence from this student's mastery/performance only — never STU001 defaults."""
    _ = has_signals
    perf = student.get("performance") or {}
    subject_acc = profile.get("subjectAccuracy") or {}
    order = subject_order or _subject_order_for_student(student)

    rows = [
        {
            "subject": subject,
            "score": _subject_score(subject, subject_acc, perf),
        }
        for subject in order
    ]
    for row in rows:
        row["tone"] = _tone(row["score"]) if row["score"] > 0 else "warn"
    return rows


def build_personalized_coach(student_id: str) -> dict[str, Any] | None:
    student = get_student_by_id(student_id)
    if student is None:
        return None

    profile = generate_student_profile(student_id)
    recommendation = generate_recommendation(student_id)
    roadmap = get_roadmap_by_student(student_id) or {}
    quizzes = get_quizzes_by_student(student_id) or []
    roadmap_steps = roadmap.get("roadmap") or []
    subject_order = _subject_order_for_student(student)

    # Prefer live mastery/quiz weak list; ignore seed-style student.weakConcepts unless
    # they came through the intelligence profile.
    weak = sorted(profile.get("weakConcepts") or [], key=_mastery)
    weak_names = {str(w.get("concept")) for w in weak}
    has_practice = bool(quizzes) or bool(profile.get("conceptMastery"))
    has_weak = bool(weak)

    nbla = roadmap.get("nextBestLearningAction") or {}
    upcoming = student.get("upcomingClass") or {}
    live_topic = upcoming.get("chapter") or None
    pending = _first_pending_step(roadmap_steps)
    rec = recommendation.get("recommendation") or {}

    # Priority: real weak concept > recommendation > roadmap NBA > first pending
    focus_concept = (
        (weak[0].get("concept") if weak else None)
        or rec.get("concept")
        or str(rec.get("action") or "")
        .replace("Revise ", "")
        .replace("Start ", "")
        .strip()
        or nbla.get("concept")
        or (pending or {}).get("chapter")
        or "Getting started"
    )
    focus_subject = _normalize_subject(
        (weak[0].get("subject") if weak else None)
        or rec.get("subject")
        or _infer_subject(str(focus_concept), quizzes, roadmap_steps)
    )

    if has_weak:
        focus_reason = rec.get("reason") or nbla.get("reason") or (
            f"{focus_concept} needs attention based on your recent practice."
        )
        focus_title = f"Revise {focus_concept}"
        focus_why = [
            f"Your mastery in {focus_concept} is low.",
            (
                f"Upcoming class covers {live_topic}."
                if live_topic
                else f"This unlocks progress in {focus_subject}."
            ),
            f"Completing this session should improve {focus_subject} performance.",
        ]
        focus_cta = "Continue Learning"
        focus_priority = rec.get("priority") or nbla.get("priority") or "High"
    else:
        focus_reason = (
            nbla.get("reason")
            or rec.get("reason")
            or f"Begin your path with {focus_concept}."
        )
        focus_title = f"Start {focus_concept}"
        focus_why = [
            "No weak concepts yet — keep building from your roadmap.",
            f"Begin with {focus_concept}.",
            "Quizzes and practice will personalize this coach board.",
        ]
        focus_cta = "Start Learning"
        focus_priority = "Medium"

    focus_time = int(
        rec.get("estimatedTime")
        or nbla.get("estimatedTime")
        or (pending or {}).get("estimatedTime")
        or get_learning_time(str(focus_concept))
        or 25
    )
    expected_improvement = int(nbla.get("expectedImprovement") or 10)

    lectures, lectures_by_subject = _build_weak_lectures(
        weak, quizzes, roadmap_steps, subject_order=subject_order
    )
    prereq_block, prereq_by_subject = _build_prerequisite_recoveries(
        roadmap_steps, weak, live_topic, subject_order=subject_order
    )

    # Smart revision whenever there is practice signal (weak concepts and/or quizzes)
    smart_revision = None
    if has_weak or quizzes:
        smart_revision = _build_smart_revision(
            weak=weak,
            focus_concept=str(focus_concept or ""),
            focus_subject=str(focus_subject or "Physics"),
            focus_time=focus_time,
            student=student,
            quizzes=quizzes,
            profile=profile,
        )

    # Mistakes from quizzes, or from mastery wrong-history — never Vector Addition filler
    mastery_docs = []
    if profile.get("source") == "concept_mastery" and profile.get("weakConcepts"):
        mastery_docs = profile.get("weakConcepts") or []
    similar = _mistake_summary(quizzes, mastery_docs)

    goal = student.get("goal") or recommendation.get("goal") or {}
    target_rank = goal.get("targetRank") or 1000
    exam = goal.get("targetExam") or goal.get("exam") or "JEE Advanced"
    rank_impact = {
        "improveConcept": focus_concept,
        "accuracyLift": max(6, min(12, expected_improvement)),
        "scoreLift": max(8, min(15, expected_improvement)),
        "goalLabel": f"AIR < {target_rank}",
        "exam": exam,
        "cta": "View Impact",
        "why": [
            f"Improving {focus_concept} strengthens {focus_subject}.",
            f"Expected accuracy lift ~{max(6, min(12, expected_improvement))}%.",
            f"That progress moves you closer to {exam} rank goal.",
        ],
    }

    return {
        "studentId": student_id,
        "studentName": student.get("name") or "Learner",
        "greetingName": (student.get("name") or "Learner").split()[0],
        "goal": goal,
        "upcomingClass": upcoming if upcoming else None,
        "learningJourney": _build_journey(roadmap_steps, weak_names, str(focus_concept)),
        "focusToday": {
            "title": focus_title,
            "concept": focus_concept,
            "reason": focus_reason,
            "estimatedTime": focus_time,
            "priority": focus_priority,
            "cta": focus_cta,
            "subject": focus_subject,
            "why": focus_why,
        },
        "weakConceptLectures": lectures,
        "weakConceptLecturesBySubject": lectures_by_subject,
        "coachSchemaVersion": 2,
        "prerequisiteRecovery": prereq_block,
        "prerequisiteRecoveryBySubject": prereq_by_subject,
        "smartRevision": smart_revision,
        "similarMistakes": similar,
        "confidenceMeter": _confidence_meter(
            profile, student, has_practice, subject_order
        ),
        "rankImpact": rank_impact,
        "recommendation": rec,
        "learningPlan": recommendation.get("learningPlan"),
        "hasPracticeData": has_practice,
        "hasWeakConcepts": has_weak,
    }
