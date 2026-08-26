"""Daily roadmap built from physics/chemistry/maths/biology.json topic catalogs."""

from __future__ import annotations

import random
from datetime import date, datetime, timedelta, timezone
from typing import Any

from app.db.mongo import get_roadmaps_collection
from app.services.topic_json_loader import TopicJsonLoader

STREAM_SUBJECTS: dict[str, list[str]] = {
    "JEE": ["Physics", "Chemistry", "Maths"],
    "NEET": ["Physics", "Chemistry", "Biology"],
}

STREAM_EXAMS: dict[str, str] = {
    "JEE": "JEE Advanced",
    "NEET": "NEET UG",
}

DEFAULT_TOPIC_MINS = 25
DEFAULT_DAILY_HOURS = 2
SYLLABUS_VERSION = 3  # hour-based daily budget; lecture mins varied in sync


def _today() -> date:
    return datetime.now(timezone.utc).date()


def clamp_daily_hours(hours: float | int | None) -> int:
    try:
        value = int(round(float(hours)))
    except (TypeError, ValueError):
        value = DEFAULT_DAILY_HOURS
    return max(1, min(10, value))


def daily_budget_from_hours(hours: float | int | None) -> int:
    """Convert self-study hours (1–10) into a daily minute budget."""
    return clamp_daily_hours(hours) * 60


def resolve_stream_key(stream: str | None) -> str:
    key = (stream or "JEE").strip().upper()
    if key in {"NEET", "NEET UG"} or key.startswith("NEET") or "NEET" in key:
        return "NEET"
    if key in {"JEE", "JEE MAIN", "JEE ADVANCED"} or "JEE" in key:
        return "JEE"
    return "JEE"


def subjects_for_stream(stream: str | None) -> list[str]:
    """Canonical subject list for roadmap / UI filtering."""
    stream_key = resolve_stream_key(stream)
    return list(STREAM_SUBJECTS.get(stream_key) or STREAM_SUBJECTS["JEE"])


def display_subjects_for_stream(stream: str | None) -> list[str]:
    """UI labels (Maths → Mathematics)."""
    out: list[str] = []
    for name in subjects_for_stream(stream):
        if name.lower() in {"math", "maths"}:
            out.append("Mathematics")
        else:
            out.append(name)
    return out


def _distribute_minutes(
    count: int,
    total: int,
    *,
    rng: random.Random,
    min_mins: int = 18,
    max_mins: int = 48,
) -> list[int]:
    """Split `total` into `count` varied minutes that look realistic and sum exactly."""
    if count <= 0:
        return []
    if count == 1:
        return [max(1, int(total))]

    total = max(count, int(total))
    # Keep bounds feasible for this total
    lo = min(min_mins, max(12, total // count))
    hi = max(max_mins, (total + count - 1) // count)
    if lo * count > total:
        lo = max(1, total // count)
    if hi * count < total:
        hi = (total + count - 1) // count

    weights = [rng.uniform(0.55, 1.45) for _ in range(count)]
    weight_sum = sum(weights) or 1.0
    mins = [int(round(total * w / weight_sum)) for w in weights]
    mins = [max(lo, min(hi, m)) for m in mins]

    # Fix rounding / clamp drift so sum == total
    diff = total - sum(mins)
    guard = 0
    while diff != 0 and guard < count * 80:
        order = list(range(count))
        rng.shuffle(order)
        progressed = False
        for i in order:
            if diff == 0:
                break
            if diff > 0 and mins[i] < hi:
                mins[i] += 1
                diff -= 1
                progressed = True
            elif diff < 0 and mins[i] > lo:
                mins[i] -= 1
                diff += 1
                progressed = True
        if not progressed:
            # Relax bounds if stuck
            if diff > 0:
                hi += 1
            else:
                lo = max(1, lo - 1)
        guard += 1

    if sum(mins) != total and mins:
        mins[-1] += total - sum(mins)
        mins[-1] = max(1, mins[-1])
    return mins


def _allocate_varied_day_minutes(
    curriculum: list[dict[str, Any]],
    daily_budget_mins: int,
    *,
    seed_key: str = "",
) -> list[dict[str, Any]]:
    """
    Give each day's topics varied estimatedTime values that sum to the
    student's daily study budget (e.g. 155 / 180 mins).
    """
    budget = max(1, int(daily_budget_mins or 90))
    groups: dict[int, list[int]] = {}
    out = [dict(item) for item in curriculum]

    for idx, item in enumerate(out):
        if str(item.get("status") or "").lower() in {"completed", "done"}:
            continue
        if item.get("dayIndex") is None:
            continue
        day_i = int(item["dayIndex"])
        groups.setdefault(day_i, []).append(idx)

    for day_i, indices in groups.items():
        topic_ids = ",".join(str(out[i].get("topicId") or i) for i in indices)
        rng = random.Random(f"{seed_key}|day{day_i}|{topic_ids}|{budget}")
        parts = _distribute_minutes(len(indices), budget, rng=rng)
        for i, mins in zip(indices, parts):
            out[i]["estimatedTime"] = mins

    return out


def _today_plan_payload(
    curriculum: list[dict[str, Any]],
    *,
    plan_date: str,
    budget: int,
) -> dict[str, Any]:
    today_items = _today_topics(curriculum)
    total = sum(int(t.get("estimatedTime") or 0) for t in today_items)
    # Prefer exact budget when today's pack was allocated to it
    if today_items and abs(total - budget) <= 2:
        total = budget
    return {
        "date": plan_date,
        "totalMins": total or budget,
        "topics": [
            {
                "topicId": t["topicId"],
                "subject": t["subject"],
                "chapter": t["chapter"],
                "topic": t["topic"],
                "estimatedTime": t.get("estimatedTime"),
                "status": t.get("status"),
            }
            for t in today_items
        ],
    }


def _topic_minutes(topic: dict[str, Any]) -> int:
    mcqs = topic.get("mcqs") or []
    # Rough study block: video + practice
    return min(40, max(20, DEFAULT_TOPIC_MINS + min(len(mcqs), 3) * 2))


def build_curriculum_queue(
    stream: str,
    *,
    daily_study_hours: float | int | None = None,
) -> tuple[list[dict[str, Any]], int, str]:
    """Flatten subject JSON catalogs (physics/chemistry/...) into a topic queue."""
    stream_key = resolve_stream_key(stream)
    subjects = STREAM_SUBJECTS.get(stream_key) or STREAM_SUBJECTS["JEE"]
    exam = STREAM_EXAMS.get(stream_key, stream_key)
    budget = daily_budget_from_hours(daily_study_hours)
    loader = TopicJsonLoader()

    queue: list[dict[str, Any]] = []
    order = 0
    for subject in subjects:
        try:
            details = loader.get_topic_details(subject)
        except Exception:
            continue
        # Keep catalog file order (chapter order × topicOrder as loaded)
        for detail in details:
            order += 1
            video = None
            if detail.video is not None:
                video = {
                    "platform": detail.video.platform,
                    "title": detail.video.title,
                    "channel": detail.video.channel,
                    "url": detail.video.url,
                }
            mcqs = [
                {
                    "question": m.question,
                    "options": m.options,
                    "correctAnswer": m.correctAnswer,
                    "solution": m.solution,
                }
                for m in (detail.mcqs or [])
            ]
            mins = _topic_minutes({"mcqs": mcqs})
            # Canonical UI subject label
            subject_label = "Mathematics" if subject.lower() in {"maths", "math"} else subject
            queue.append(
                {
                    "topicId": detail.topicId,
                    "order": order,
                    "subject": subject_label if subject_label != "Maths" else "Mathematics",
                    "catalogSubject": subject,
                    "category": detail.chapterName or subject,
                    "chapter": detail.chapterName or subject,
                    "chapterId": detail.chapterId,
                    "topic": detail.topicName,
                    "topicOrder": detail.topicOrder,
                    "learningObjective": detail.learningObjective,
                    "keywords": detail.keywords or [],
                    "prerequisites": detail.prerequisites or [],
                    "estimatedTime": mins,
                    "video": video,
                    "mcqs": mcqs,
                    "status": "Locked",
                    "completedAt": None,
                    "plannedDate": None,
                    "dayIndex": None,
                }
            )

    # Fix Maths display: keep Mathematics for UI, Maths in catalogSubject
    for item in queue:
        if str(item.get("catalogSubject") or "").lower() in {"maths", "math"}:
            item["subject"] = "Mathematics"

    return queue, budget, exam


def _assign_day_indices(
    curriculum: list[dict[str, Any]],
    daily_budget_mins: int,
) -> list[dict[str, Any]]:
    """
    Pack incomplete topics into study days using round-robin subjects
    so one day is not a dump of every chapter.
    """
    pending = [dict(item) for item in curriculum if item.get("status") != "Completed"]
    completed = [dict(item) for item in curriculum if item.get("status") == "Completed"]

    # Group remaining by subject preserving order
    by_subject: dict[str, list[dict[str, Any]]] = {}
    subject_order: list[str] = []
    for item in pending:
        subj = item["subject"]
        if subj not in by_subject:
            by_subject[subj] = []
            subject_order.append(subj)
        by_subject[subj].append(item)

    pointers = {s: 0 for s in subject_order}
    day_index = 0
    scheduled: list[dict[str, Any]] = []

    while any(pointers[s] < len(by_subject[s]) for s in subject_order):
        used = 0
        picked_this_day = 0
        # Round-robin subjects until the student's daily hour budget is filled
        made_progress = True
        while made_progress:
            made_progress = False
            for subj in subject_order:
                if pointers[subj] >= len(by_subject[subj]):
                    continue
                topic = by_subject[subj][pointers[subj]]
                mins = int(topic.get("estimatedTime") or 25)
                # Always allow the first topic of the day; then stay within budget
                if picked_this_day > 0 and used + mins > daily_budget_mins:
                    continue
                topic = dict(topic)
                topic["dayIndex"] = day_index
                topic["status"] = "Pending" if day_index == 0 else "Locked"
                if day_index > 0:
                    topic["unlockCondition"] = "Complete today's plan first"
                scheduled.append(topic)
                pointers[subj] += 1
                used += mins
                picked_this_day += 1
                made_progress = True
                if used >= daily_budget_mins:
                    break

        if picked_this_day == 0:
            break
        day_index += 1

    # Keep completed at front of curriculum history with their dates
    return completed + scheduled


def _apply_planned_dates(
    curriculum: list[dict[str, Any]],
    start: date,
) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for item in curriculum:
        row = dict(item)
        if row.get("status") == "Completed":
            out.append(row)
            continue
        day_i = int(row.get("dayIndex") or 0)
        planned = start + timedelta(days=day_i)
        row["plannedDate"] = planned.isoformat()
        if day_i == 0:
            row["status"] = "Pending"
            row["priority"] = "High"
            row.pop("unlockCondition", None)
            row["dayLabel"] = "Today"
        elif day_i == 1:
            row["status"] = "Locked"
            row["dayLabel"] = "Tomorrow"
            row["unlockCondition"] = "Available tomorrow after today's topics"
        else:
            row["status"] = "Future" if day_i > 3 else "Locked"
            row["dayLabel"] = f"Day +{day_i}"
            row["unlockCondition"] = f"Scheduled for {planned.isoformat()}"
        out.append(row)
    return out


def _to_roadmap_steps(curriculum: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """UI-facing steps (Home groups by subject) with lesson payloads for PL."""
    steps: list[dict[str, Any]] = []
    subject_counters: dict[str, int] = {}
    for item in curriculum:
        subject = item["subject"]
        subject_counters[subject] = subject_counters.get(subject, 0) + 1
        step_n = subject_counters[subject]
        display = f"{item['chapter']} · {item['topic']}"
        video = item.get("video")
        step = {
            "step": step_n,
            "topicId": item["topicId"],
            "subject": subject,
            "catalogSubject": item.get("catalogSubject") or subject,
            "category": item.get("category") or item.get("chapter") or subject,
            "chapter": display,
            "chapterName": item["chapter"],
            "chapterId": item.get("chapterId"),
            "topic": item["topic"],
            "estimatedTime": item.get("estimatedTime") or 25,
            "status": item.get("status") or "Locked",
            "plannedDate": item.get("plannedDate"),
            "dayIndex": item.get("dayIndex"),
            "dayLabel": item.get("dayLabel"),
            "resources": {
                "videoId": f"VID-{str(item['topicId']).upper()}",
                "quizId": f"QZ-{str(item['topicId']).upper()}",
                "notesId": f"NOTE-{str(item['topicId']).upper()}",
                "videoUrl": (video or {}).get("url") if isinstance(video, dict) else None,
            },
            "lesson": {
                "topicId": item["topicId"],
                "topicName": item["topic"],
                "topicOrder": item.get("topicOrder") or step_n,
                "learningObjective": item.get("learningObjective"),
                "keywords": item.get("keywords") or [],
                "prerequisites": item.get("prerequisites") or [],
                "video": video,
                "mcqs": item.get("mcqs") or [],
                "chapterId": item.get("chapterId"),
                "chapterName": item.get("chapter"),
                "subject": subject,
            },
        }
        if item.get("priority"):
            step["priority"] = item["priority"]
        if item.get("unlockCondition"):
            step["unlockCondition"] = item["unlockCondition"]
        if item.get("completedAt"):
            step["completedAt"] = item["completedAt"]
        steps.append(step)
    return steps


def _today_topics(curriculum: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        item
        for item in curriculum
        if item.get("status") == "Pending" or item.get("dayLabel") == "Today"
    ]


def _next_best(curriculum: list[dict[str, Any]], exam: str) -> dict[str, Any]:
    today = _today_topics(curriculum)
    first = today[0] if today else next(
        (c for c in curriculum if c.get("status") != "Completed"),
        None,
    )
    if not first:
        return {
            "priority": "Low",
            "concept": "Syllabus complete",
            "reason": "You finished the current syllabus block. Great work!",
            "estimatedTime": 0,
            "expectedImprovement": 0,
        }
    return {
        "priority": "High",
        "concept": first["topic"],
        "reason": (
            f"Today's focus: {first['topic']} "
            f"({first['chapter']}, {first['subject']}) for {exam}."
        ),
        "estimatedTime": int(first.get("estimatedTime") or 25),
        "expectedImprovement": 8,
        "subject": first["subject"],
        "chapter": first["chapter"],
        "topicId": first["topicId"],
    }


def build_daily_roadmap_document(
    *,
    student_id: str,
    stream: str = "JEE",
    target_rank: int = 1000,
    target_exam: str | None = None,
    daily_study_hours: float | int | None = None,
) -> dict[str, Any]:
    hours = clamp_daily_hours(daily_study_hours)
    queue, budget, exam = build_curriculum_queue(stream, daily_study_hours=hours)
    exam = target_exam or exam
    start = _today()
    seed = f"{student_id}:{start.isoformat()}:{hours}"
    curriculum = _allocate_varied_day_minutes(
        _apply_planned_dates(
            _assign_day_indices(queue, budget),
            start,
        ),
        budget,
        seed_key=seed,
    )
    visible = home_visible_steps(curriculum)
    if not visible:
        visible = [
            s
            for s in _to_roadmap_steps(curriculum)
            if str(s.get("status") or "").lower() == "pending"
        ][:6]

    completed = sum(1 for c in curriculum if c.get("status") == "Completed")
    total = len(curriculum) or 1

    return {
        "studentId": student_id,
        "stream": resolve_stream_key(stream),
        "planMode": "daily-syllabus",
        "source": "topic-json",
        "syllabusVersion": SYLLABUS_VERSION,
        "dailyStudyHours": hours,
        "dailyBudgetMins": budget,
        "planDate": start.isoformat(),
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "goal": {
            "exam": exam,
            "targetRank": int(target_rank),
            "targetDate": "2027-04-15",
        },
        "currentStatus": {
            "overallProgress": round(100 * completed / total),
            "predictedScore": 0,
            "targetScore": 250,
            "topicsCompleted": completed,
            "topicsTotal": total,
        },
        "nextBestLearningAction": _next_best(curriculum, exam),
        "todayPlan": _today_plan_payload(
            curriculum,
            plan_date=start.isoformat(),
            budget=budget,
        ),
        "roadmap": visible,
        "curriculum": curriculum,
        "milestones": [
            {
                "title": f"Reach AIR < {int(target_rank)}",
                "progress": round(100 * completed / total),
                "reward": "Goal Setter Badge",
            }
        ],
    }


def save_roadmap_doc(doc: dict[str, Any]) -> dict[str, Any]:
    collection = get_roadmaps_collection()
    student_id = doc["studentId"]
    payload = dict(doc)
    payload.pop("_id", None)
    collection.update_one(
        {"studentId": student_id},
        {"$set": payload},
        upsert=True,
    )
    saved = collection.find_one({"studentId": student_id})
    if not saved:
        return payload
    saved = dict(saved)
    saved.pop("_id", None)
    return saved


def home_visible_steps(curriculum: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Today + Tomorrow only — shared by Home and Personalized Learning."""
    steps = _to_roadmap_steps(curriculum)
    return [s for s in steps if s.get("dayLabel") in {"Today", "Tomorrow"}]


def sync_home_roadmap(doc: dict[str, Any]) -> dict[str, Any]:
    """Refresh saved `roadmap` list and vary lecture mins to match daily budget."""
    if not doc or doc.get("planMode") != "daily-syllabus":
        return doc
    budget = int(doc.get("dailyBudgetMins") or 90)
    plan_date = doc.get("planDate") or _today().isoformat()
    seed = f"{doc.get('studentId')}:{plan_date}:{budget}"
    curriculum = _allocate_varied_day_minutes(
        list(doc.get("curriculum") or []),
        budget,
        seed_key=seed,
    )
    visible = home_visible_steps(curriculum)
    today_plan = _today_plan_payload(
        curriculum,
        plan_date=plan_date,
        budget=budget,
    )

    changed = (
        [s.get("topicId") for s in (doc.get("roadmap") or [])]
        != [s.get("topicId") for s in visible]
        or (doc.get("todayPlan") or {}).get("totalMins") != today_plan.get("totalMins")
        or any(
            int((a or {}).get("estimatedTime") or 0)
            != int((b or {}).get("estimatedTime") or 0)
            for a, b in zip(doc.get("curriculum") or [], curriculum)
        )
    )
    if not changed:
        # Still refresh times when every open topic shows the same flat duration
        open_times = [
            int(t.get("estimatedTime") or 0)
            for t in curriculum
            if str(t.get("status") or "").lower() not in {"completed", "done"}
            and t.get("dayIndex") is not None
        ]
        if open_times and len(set(open_times)) > 1:
            return doc
        if not open_times:
            return doc

    updated = dict(doc)
    updated["curriculum"] = curriculum
    updated["roadmap"] = visible
    updated["todayPlan"] = today_plan
    return save_roadmap_doc(updated)


def roll_daily_plan(doc: dict[str, Any]) -> dict[str, Any]:
    """
    If calendar day changed, rebuild day indices from remaining topics
    so tomorrow's topics become Today's plan.
    """
    if not doc:
        return doc
    if doc.get("planMode") != "daily-syllabus":
        return doc

    plan_date = doc.get("planDate")
    today = _today().isoformat()
    if plan_date == today:
        return sync_home_roadmap(doc)

    curriculum = list(doc.get("curriculum") or [])
    if not curriculum:
        return doc

    budget = int(doc.get("dailyBudgetMins") or 90)
    # Incomplete topics from previous days stay in the queue (re-scheduled)
    for item in curriculum:
        if item.get("status") != "Completed":
            item["status"] = "Locked"
            item["dayIndex"] = None
            item["plannedDate"] = None
            item.pop("dayLabel", None)
            item.pop("priority", None)

    curriculum = _allocate_varied_day_minutes(
        _apply_planned_dates(
            _assign_day_indices(curriculum, budget),
            _today(),
        ),
        budget,
        seed_key=f"{doc.get('studentId')}:{today}:{budget}",
    )
    doc = dict(doc)
    doc["curriculum"] = curriculum
    doc["planDate"] = today
    doc["syllabusVersion"] = SYLLABUS_VERSION
    doc["todayPlan"] = _today_plan_payload(
        curriculum,
        plan_date=today,
        budget=budget,
    )
    doc["roadmap"] = home_visible_steps(curriculum)
    exam = (doc.get("goal") or {}).get("exam") or "JEE"
    doc["nextBestLearningAction"] = _next_best(curriculum, exam)
    completed = sum(1 for c in curriculum if c.get("status") == "Completed")
    total = len(curriculum) or 1
    doc["currentStatus"] = {
        **(doc.get("currentStatus") or {}),
        "overallProgress": round(100 * completed / total),
        "topicsCompleted": completed,
        "topicsTotal": total,
    }
    if doc.get("milestones"):
        doc["milestones"][0]["progress"] = round(100 * completed / total)
    return save_roadmap_doc(doc)


def mark_topic_studied(
    student_id: str,
    *,
    topic: str | None = None,
    chapter: str | None = None,
    subject: str | None = None,
    topic_id: str | None = None,
    mastery: float | None = None,
) -> dict[str, Any] | None:
    """
    Mark a syllabus topic completed when the student practices it
    (mastery >= 60 or explicit completion). Incomplete topics stay Pending.
    """
    collection = get_roadmaps_collection()
    doc = collection.find_one({"studentId": student_id})
    if not doc:
        return None
    doc = dict(doc)
    doc.pop("_id", None)
    if doc.get("planMode") != "daily-syllabus":
        return doc

    curriculum = list(doc.get("curriculum") or [])
    topic_l = (topic or "").strip().lower()
    chapter_l = (chapter or "").strip().lower()
    subject_l = (subject or "").strip().lower()

    # Require decent session before auto-completing
    if mastery is not None and mastery < 60:
        return doc

    changed = False
    now = datetime.now(timezone.utc).isoformat()
    for item in curriculum:
        if item.get("status") == "Completed":
            continue
        if topic_id and item.get("topicId") == topic_id:
            match = True
        else:
            match = False
            if topic_l and topic_l in str(item.get("topic") or "").lower():
                match = True
            elif topic_l and topic_l in str(item.get("chapter") or "").lower():
                match = True
            elif chapter_l and chapter_l == str(item.get("chapter") or "").lower():
                if not subject_l or subject_l == str(item.get("subject") or "").lower():
                    match = True
        if not match:
            continue
        item["status"] = "Completed"
        item["completedAt"] = now
        item["dayLabel"] = "Done"
        item.pop("unlockCondition", None)
        changed = True
        break

    if not changed:
        return doc

    doc["curriculum"] = curriculum
    # Re-pack remaining days from today
    for item in curriculum:
        if item.get("status") != "Completed":
            item["status"] = "Locked"
            item["dayIndex"] = None
            item.pop("dayLabel", None)
            item.pop("priority", None)
    budget = int(doc.get("dailyBudgetMins") or 90)
    plan_date = _today().isoformat()
    curriculum = _allocate_varied_day_minutes(
        _apply_planned_dates(
            _assign_day_indices(curriculum, budget),
            _today(),
        ),
        budget,
        seed_key=f"{student_id}:{plan_date}:{budget}",
    )
    doc["curriculum"] = curriculum
    doc["planDate"] = plan_date
    doc["syllabusVersion"] = SYLLABUS_VERSION
    doc["todayPlan"] = _today_plan_payload(
        curriculum,
        plan_date=plan_date,
        budget=budget,
    )
    doc["roadmap"] = home_visible_steps(curriculum)
    exam = (doc.get("goal") or {}).get("exam") or "JEE"
    doc["nextBestLearningAction"] = _next_best(curriculum, exam)
    completed = sum(1 for c in curriculum if c.get("status") == "Completed")
    total = len(curriculum) or 1
    doc["currentStatus"] = {
        **(doc.get("currentStatus") or {}),
        "overallProgress": round(100 * completed / total),
        "topicsCompleted": completed,
        "topicsTotal": total,
    }
    if doc.get("milestones"):
        doc["milestones"][0]["progress"] = round(100 * completed / total)
    return save_roadmap_doc(doc)
