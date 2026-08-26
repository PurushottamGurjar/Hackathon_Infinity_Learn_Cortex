import json
from typing import Any

from fastapi import HTTPException

from app.services.student_intelligence import generate_student_profile
from app.services.prompt_builder import build_roadmap_prompt
from app.services.gemini_service import generate_roadmap
from app.services.daily_roadmap_service import display_subjects_for_stream

DEFAULT_SUBJECTS = ["Physics", "Chemistry", "Mathematics"]


def _norm(value: str | None) -> str:
    return " ".join(str(value or "").strip().lower().split())


def _default_subjects_for_profile(profile: dict[str, Any]) -> list[str]:
    student = profile.get("student") or {}
    goal = student.get("goal") or {}
    stream = (
        student.get("stream")
        or student.get("course")
        or goal.get("targetExam")
        or goal.get("exam")
        or "JEE"
    )
    return display_subjects_for_stream(stream) or list(DEFAULT_SUBJECTS)


def _infer_subjects(profile: dict[str, Any]) -> list[str]:
    subjects: list[str] = []
    seen: set[str] = set()
    defaults = _default_subjects_for_profile(profile)

    def add(name: str | None) -> None:
        cleaned = (name or "").strip()
        if not cleaned:
            return
        key = _norm(cleaned)
        if key in seen:
            return
        seen.add(key)
        for default in defaults:
            if _norm(default) == key:
                subjects.append(default)
                return
        if key in {"math", "maths", "mathematics"}:
            subjects.append("Mathematics")
            return
        subjects.append(cleaned.title())

    student = profile.get("student") or {}
    for item in student.get("weakSubjects") or []:
        add(item)

    for key in (profile.get("subjectAccuracy") or {}):
        add(key)

    if not subjects:
        for name in defaults:
            add(name)

    if len(subjects) < 2:
        for name in defaults:
            add(name)

    # Keep only subjects allowed for this exam stream
    allowed = {_norm(s) for s in defaults}
    filtered = [s for s in subjects if _norm(s) in allowed]
    return filtered or list(defaults)


def _empty_subject_block(subject: str) -> dict[str, Any]:
    return {
        "subject": subject,
        "todayTasks": [],
        "weeklyTarget": "",
        "todayMotivation": "",
    }


def _normalize_subject_wise(
    roadmap: dict[str, Any],
    profile: dict[str, Any],
) -> dict[str, Any]:
    """
    Guarantee a subject-wise response shape.

    Accepts either the new `subjects[]` schema or a legacy flat
    `todayTasks` list (optionally with a `subject` field on each task).
    """
    expected = _infer_subjects(profile)
    by_subject: dict[str, dict[str, Any]] = {
        _norm(name): _empty_subject_block(name) for name in expected
    }

    # Preferred shape
    if isinstance(roadmap.get("subjects"), list) and roadmap["subjects"]:
        for block in roadmap["subjects"]:
            if not isinstance(block, dict):
                continue
            subject = (block.get("subject") or "").strip() or "General"
            key = _norm(subject)
            if key not in by_subject:
                by_subject[key] = _empty_subject_block(subject)
                expected.append(by_subject[key]["subject"])

            target = by_subject[key]
            target["subject"] = (
                next((s for s in expected if _norm(s) == key), subject)
            )
            tasks = block.get("todayTasks") or block.get("today") or []
            if isinstance(tasks, list):
                normalized_tasks = []
                for i, task in enumerate(tasks, start=1):
                    if not isinstance(task, dict):
                        continue
                    item = dict(task)
                    item.setdefault("priority", i)
                    item["subject"] = target["subject"]
                    normalized_tasks.append(item)
                target["todayTasks"] = normalized_tasks
            target["weeklyTarget"] = (
                block.get("weeklyTarget")
                or block.get("weeklyGoal")
                or target["weeklyTarget"]
            )
            target["todayMotivation"] = (
                block.get("todayMotivation")
                or block.get("motivation")
                or target["todayMotivation"]
            )
    else:
        # Legacy flat tasks → bucket by subject field, else first expected subject
        flat_tasks = roadmap.get("todayTasks") or roadmap.get("today") or []
        if isinstance(flat_tasks, list):
            for i, task in enumerate(flat_tasks, start=1):
                if not isinstance(task, dict):
                    continue
                subject = (task.get("subject") or "").strip()
                key = _norm(subject) if subject else _norm(expected[0])
                if key not in by_subject:
                    label = subject or expected[0]
                    by_subject[key] = _empty_subject_block(label)
                    expected.append(by_subject[key]["subject"])
                item = dict(task)
                item.setdefault("priority", i)
                item["subject"] = by_subject[key]["subject"]
                by_subject[key]["todayTasks"].append(item)

        # Put single weekly/motivation on first subject if present
        weekly = roadmap.get("weeklyTarget") or roadmap.get("weeklyGoal") or ""
        motivation = (
            roadmap.get("todayMotivation") or roadmap.get("motivation") or ""
        )
        if expected:
            first_key = _norm(expected[0])
            if weekly and not by_subject[first_key]["weeklyTarget"]:
                by_subject[first_key]["weeklyTarget"] = weekly
            if motivation and not by_subject[first_key]["todayMotivation"]:
                by_subject[first_key]["todayMotivation"] = motivation

    subjects = [by_subject[_norm(name)] for name in expected if _norm(name) in by_subject]

    # Deduplicate while preserving order
    seen: set[str] = set()
    ordered: list[dict[str, Any]] = []
    for block in subjects:
        key = _norm(block["subject"])
        if key in seen:
            continue
        seen.add(key)
        ordered.append(block)

    return {
        "studentId": (profile.get("student") or {}).get("studentId"),
        "subjects": ordered,
        "overallWeeklyTarget": roadmap.get("overallWeeklyTarget")
        or roadmap.get("weeklyTarget")
        or roadmap.get("weeklyGoal")
        or "",
        "overallMotivation": roadmap.get("overallMotivation")
        or roadmap.get("todayMotivation")
        or roadmap.get("motivation")
        or "",
        "summary": {
            "subjectCount": len(ordered),
            "totalTodayTasks": sum(len(s.get("todayTasks") or []) for s in ordered),
            "subjects": [s["subject"] for s in ordered],
        },
    }


def generate_ai_roadmap(student_id: str, subject: str | None = None):
    profile = generate_student_profile(student_id)

    if not profile.get("student"):
        raise HTTPException(status_code=404, detail=f"Student '{student_id}' not found")

    prompt = build_roadmap_prompt(profile)

    try:
        response = generate_roadmap(prompt)
        roadmap = json.loads(response)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini returned invalid JSON: {exc}",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to generate roadmap: {exc}",
        ) from exc

    if not isinstance(roadmap, dict):
        raise HTTPException(status_code=502, detail="Gemini roadmap must be a JSON object")

    normalized = _normalize_subject_wise(roadmap, profile)

    if subject:
        subject_key = _norm(subject)
        filtered = [
            block
            for block in normalized["subjects"]
            if _norm(block.get("subject")) == subject_key
        ]
        if not filtered:
            raise HTTPException(
                status_code=404,
                detail=f"No roadmap generated for subject '{subject}'",
            )
        normalized["subjects"] = filtered
        normalized["summary"] = {
            "subjectCount": 1,
            "totalTodayTasks": len(filtered[0].get("todayTasks") or []),
            "subjects": [filtered[0]["subject"]],
            "filteredSubject": filtered[0]["subject"],
        }

    return normalized
