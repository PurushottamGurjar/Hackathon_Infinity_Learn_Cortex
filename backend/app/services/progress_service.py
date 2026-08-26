"""Build chart-ready progress data for day / week / month views."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Literal

from app.db.learning_repository import list_concept_mastery, list_learning_events_in_range
from app.db.student_repository import get_quizzes_by_student, get_student_by_id

Period = Literal["day", "week", "month"]


def _parse_event_time(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        text = value.replace("Z", "+00:00")
        dt = datetime.fromisoformat(text)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        return None


def _period_window(period: Period, now: datetime) -> tuple[datetime, list[str], str]:
    """
    Return (start_datetime, bucket_labels, bucket_mode).

    day   → last 24 hours, hourly buckets
    week  → last 7 days, daily buckets
    month → last 30 days, daily buckets
    """
    if period == "day":
        start = now.replace(minute=0, second=0, microsecond=0) - timedelta(hours=23)
        labels = [
            (start + timedelta(hours=i)).strftime("%H:00")
            for i in range(24)
        ]
        return start, labels, "hour"

    if period == "week":
        start = (now - timedelta(days=6)).replace(hour=0, minute=0, second=0, microsecond=0)
        labels = [
            (start + timedelta(days=i)).strftime("%a %d")
            for i in range(7)
        ]
        return start, labels, "day"

    # month
    start = (now - timedelta(days=29)).replace(hour=0, minute=0, second=0, microsecond=0)
    labels = [
        (start + timedelta(days=i)).strftime("%d %b")
        for i in range(30)
    ]
    return start, labels, "day"


def _empty_series(n: int) -> list[float]:
    return [0.0] * n


def _chart(
    chart_type: str,
    title: str,
    labels: list[str],
    datasets: list[dict[str, Any]],
    description: str = "",
) -> dict[str, Any]:
    return {
        "type": chart_type,
        "title": title,
        "description": description,
        "labels": labels,
        "datasets": datasets,
    }


def _events_from_quizzes(student_id: str) -> list[dict[str, Any]]:
    """Fallback synthetic events from legacy quizzes collection."""
    events = []
    for quiz in get_quizzes_by_student(student_id):
        date = quiz.get("date")
        if not date:
            continue
        attempted_at = f"{date}T12:00:00Z"
        total = quiz.get("totalQuestions") or 0
        correct = quiz.get("correctAnswers") or 0
        events.append(
            {
                "studentId": student_id,
                "subject": quiz.get("subject"),
                "topic": quiz.get("chapter"),
                "attemptedAt": attempted_at,
                "totalQuestions": total,
                "correctCount": correct,
                "eventAccuracy": quiz.get("accuracy", 0),
            }
        )
    return events


def build_student_progress(
    student_id: str,
    period: Period = "week",
) -> dict[str, Any] | None:
    student = get_student_by_id(student_id)
    if student is None:
        return None

    if period not in ("day", "week", "month"):
        raise ValueError("period must be one of: day, week, month")

    now = datetime.now(timezone.utc)
    start, labels, mode = _period_window(period, now)
    n = len(labels)

    events = list_learning_events_in_range(student_id, start, now)
    if not events:
        # Include older quizzes that fall in the window
        events = [
            e
            for e in _events_from_quizzes(student_id)
            if (_parse_event_time(e.get("attemptedAt")) or now) >= start
        ]

    # Time-series accumulators
    accuracy_sums = _empty_series(n)
    accuracy_counts = [0] * n
    questions = _empty_series(n)
    correct_series = _empty_series(n)
    incorrect_series = _empty_series(n)
    sessions = _empty_series(n)
    subject_totals: dict[str, list[float]] = {}

    for event in events:
        dt = _parse_event_time(event.get("attemptedAt"))
        if dt is None:
            continue

        if mode == "hour":
            idx = int((dt - start).total_seconds() // 3600)
            if idx < 0 or idx >= n:
                continue
        else:
            idx = (dt.date() - start.date()).days
            if idx < 0 or idx >= n:
                continue

        total_q = int(event.get("totalQuestions") or len(event.get("questions") or []) or 0)
        correct_q = int(
            event.get("correctCount")
            if event.get("correctCount") is not None
            else sum(1 for q in (event.get("questions") or []) if q.get("correct"))
        )
        accuracy = float(event.get("eventAccuracy") or 0)
        if total_q and not accuracy:
            accuracy = round((correct_q / total_q) * 100, 2)

        accuracy_sums[idx] += accuracy
        accuracy_counts[idx] += 1
        questions[idx] += total_q
        correct_series[idx] += correct_q
        incorrect_series[idx] += max(0, total_q - correct_q)
        sessions[idx] += 1

        subject = event.get("subject") or "Unknown"
        subject_totals.setdefault(subject, []).append(accuracy)

    accuracy_avg = [
        round(accuracy_sums[i] / accuracy_counts[i], 2) if accuracy_counts[i] else None
        for i in range(n)
    ]

    # Forward-fill for a continuous visible trend (week/month charts)
    accuracy_filled: list[float | None] = []
    last_acc: float | None = None
    for value in accuracy_avg:
        if value is not None:
            last_acc = value
            accuracy_filled.append(value)
        else:
            accuracy_filled.append(last_acc)

    # Cumulative mastery-style progress (running average of session accuracy)
    cumulative = []
    running_sum = 0.0
    running_count = 0
    for value, count in zip(accuracy_avg, accuracy_counts):
        if count and value is not None:
            running_sum += value * count
            running_count += count
        cumulative.append(
            round(running_sum / running_count, 2) if running_count else None
        )

    cumulative_filled: list[float | None] = []
    last_cum: float | None = None
    for value in cumulative:
        if value is not None:
            last_cum = value
            cumulative_filled.append(value)
        else:
            cumulative_filled.append(last_cum)

    mastery_docs = list_concept_mastery(student_id)
    concept_labels = [d["concept"] for d in mastery_docs]
    concept_values = [d.get("mastery", 0) for d in mastery_docs]
    concept_colors = [
        "#22c55e"
        if d.get("classification") == "Strong"
        else "#f59e0b"
        if d.get("classification") == "Average"
        else "#ef4444"
        for d in mastery_docs
    ]

    class_counts = {"Strong": 0, "Average": 0, "Weak": 0}
    for doc in mastery_docs:
        class_counts[doc.get("classification", "Weak")] = (
            class_counts.get(doc.get("classification", "Weak"), 0) + 1
        )

    subject_labels = list(subject_totals.keys())
    subject_values = [
        round(sum(vals) / len(vals), 2) for vals in subject_totals.values()
    ]

    total_events = int(sum(sessions))
    total_questions = int(sum(questions))
    total_correct = int(sum(correct_series))
    active_buckets = sum(1 for s in sessions if s > 0)
    period_accuracy = (
        round(sum(accuracy_sums) / sum(accuracy_counts), 2)
        if sum(accuracy_counts)
        else 0
    )

    # Improvement: last activity vs first activity
    nonzero = [v for v in accuracy_avg if v is not None]
    improvement = (
        round(nonzero[-1] - nonzero[0], 2) if len(nonzero) >= 2 else 0
    )
    if improvement > 5:
        velocity = "Improving"
    elif improvement < -5:
        velocity = "Declining"
    elif nonzero:
        velocity = "Stable"
    else:
        velocity = "Not Enough Data"

    charts = {
        "accuracyTrend": _chart(
            "line",
            "Accuracy Progress",
            labels,
            [{"label": "Accuracy %", "data": accuracy_filled}],
            "Average quiz accuracy over time",
        ),
        "masteryProgress": _chart(
            "line",
            "Cumulative Mastery Progress",
            labels,
            [{"label": "Running mastery %", "data": cumulative_filled}],
            "How overall mastery is evolving across the selected period",
        ),
        "questionsAttempted": _chart(
            "bar",
            "Questions Attempted",
            labels,
            [{"label": "Questions", "data": [int(v) for v in questions]}],
            "Total questions practiced in each bucket",
        ),
        "correctVsIncorrect": _chart(
            "stackedBar",
            "Correct vs Incorrect",
            labels,
            [
                {"label": "Correct", "data": [int(v) for v in correct_series]},
                {"label": "Incorrect", "data": [int(v) for v in incorrect_series]},
            ],
            "Outcome mix for practiced questions",
        ),
        "learningActivity": _chart(
            "bar",
            "Learning Sessions",
            labels,
            [{"label": "Sessions", "data": [int(v) for v in sessions]}],
            "Number of learning events / quiz attempts",
        ),
        "masteryByConcept": _chart(
            "bar",
            "Concept Mastery",
            concept_labels,
            [
                {
                    "label": "Mastery %",
                    "data": concept_values,
                    "backgroundColor": concept_colors,
                }
            ],
            "Current mastery for each concept (green=Strong, amber=Average, red=Weak)",
        ),
        "classificationBreakdown": _chart(
            "doughnut",
            "Concept Classification",
            list(class_counts.keys()),
            [{"label": "Concepts", "data": list(class_counts.values())}],
            "How many concepts are Strong, Average, or Weak",
        ),
        "subjectAccuracy": _chart(
            "bar",
            "Subject Accuracy",
            subject_labels,
            [{"label": "Accuracy %", "data": subject_values}],
            "Average accuracy by subject in this period",
        ),
    }

    return {
        "studentId": student_id,
        "studentName": student.get("name"),
        "period": period,
        "range": {
            "start": start.isoformat().replace("+00:00", "Z"),
            "end": now.isoformat().replace("+00:00", "Z"),
            "bucket": mode,
        },
        "summary": {
            "overallAccuracy": period_accuracy,
            "confidence": student.get("confidenceScore")
            or student.get("learningProfile", {}).get("confidenceScore"),
            "retention": student.get("retentionScore")
            or student.get("learningProfile", {}).get("retentionScore"),
            "totalEvents": total_events,
            "totalQuestions": total_questions,
            "correctAnswers": total_correct,
            "incorrectAnswers": max(0, total_questions - total_correct),
            "activeBuckets": active_buckets,
            "improvement": improvement,
            "learningVelocity": velocity,
            "weakConcepts": len(
                [d for d in mastery_docs if d.get("classification") == "Weak"]
            ),
            "strongConcepts": len(
                [d for d in mastery_docs if d.get("classification") == "Strong"]
            ),
        },
        "availableCharts": list(charts.keys()),
        "charts": charts,
    }
