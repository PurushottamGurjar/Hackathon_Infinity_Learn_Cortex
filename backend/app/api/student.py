from typing import Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.db.learning_repository import list_concept_mastery, list_learning_events
from app.db.student_repository import get_student_by_id, list_students
from app.services.mastery_engine import process_learning_event
from app.services.progress_service import build_student_progress
from app.services.student_intelligence import generate_student_profile


router = APIRouter(
    prefix="/students",
    tags=["Students"]
)


class QuestionAttempt(BaseModel):
    correct: bool


class LearningEventRequest(BaseModel):
    subject: str = Field(min_length=1, examples=["Physics"])
    topic: str = Field(min_length=1, examples=["Projectile Motion"])
    subTopic: str | None = Field(default=None, examples=["Vector Resolution"])
    questions: list[QuestionAttempt] = Field(
        min_length=1,
        examples=[[{"correct": False}, {"correct": False}, {"correct": True}]],
    )
    attemptedAt: str | None = Field(
        default=None,
        examples=["2026-08-02T19:20:00Z"],
    )


@router.get("")
def get_students():
    return list_students()


@router.get("/{student_id}")
def get_student(student_id: str):
    student = get_student_by_id(student_id)

    if student is None:
        raise HTTPException(
            status_code=404,
            detail="Student not found"
        )

    return student


@router.get("/{student_id}/profile")
def get_student_profile(student_id: str):

    profile = generate_student_profile(student_id)

    if profile["student"] is None:
        raise HTTPException(
            status_code=404,
            detail="Student not found"
        )

    return profile


@router.post("/{student_id}/learning-event")
def submit_learning_event(student_id: str, payload: LearningEventRequest):
    """
    Store a quiz/learning attempt, update concept mastery history,
    refresh the student mastery profile, and return a KG next action.
    """
    try:
        result = process_learning_event(
            student_id=student_id,
            subject=payload.subject,
            topic=payload.topic,
            sub_topic=payload.subTopic,
            questions=[q.model_dump() for q in payload.questions],
            attempted_at=payload.attemptedAt,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if result is None:
        raise HTTPException(status_code=404, detail="Student not found")

    return result


@router.get("/{student_id}/learning-events")
def get_learning_events(student_id: str):
    if get_student_by_id(student_id) is None:
        raise HTTPException(status_code=404, detail="Student not found")
    return list_learning_events(student_id)


@router.get("/{student_id}/concept-mastery")
def get_student_concept_mastery(student_id: str):
    if get_student_by_id(student_id) is None:
        raise HTTPException(status_code=404, detail="Student not found")
    return list_concept_mastery(student_id)


@router.get("/{student_id}/progress")
def get_student_progress(
    student_id: str,
    period: Literal["day", "week", "month"] = Query(
        default="week",
        description="day = last 24h hourly | week = last 7 days | month = last 30 days",
    ),
):
    """
    Chart-ready student progress for graphs.

    Includes accuracy trend, questions attempted, correct vs incorrect,
    learning activity, concept mastery bars, classification doughnut,
    and subject accuracy — switchable by day / week / month.
    """
    try:
        result = build_student_progress(student_id, period=period)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if result is None:
        raise HTTPException(status_code=404, detail="Student not found")

    return result
