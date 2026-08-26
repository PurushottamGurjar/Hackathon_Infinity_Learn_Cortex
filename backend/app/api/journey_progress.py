from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.db.journey_progress_repository import (
    get_journey_progress,
    mark_topic_complete,
)

router = APIRouter(prefix="/journey-progress", tags=["Journey Progress"])


class CompleteTopicRequest(BaseModel):
    subject: str = Field(min_length=1, max_length=80)
    topicId: str = Field(min_length=1, max_length=120)
    stars: int = Field(default=0, ge=0, le=3)


@router.get("/{student_id}")
def read_progress(
    student_id: str,
    subject: str = Query(..., min_length=1, description="e.g. Chemistry"),
):
    """GET /journey-progress/STU001?subject=Chemistry"""
    subject = subject.strip()
    doc = get_journey_progress(student_id, subject)
    if doc is None:
        return {
            "studentId": student_id,
            "subject": subject,
            "completedTopicIds": [],
            "starsByTopicId": {},
        }
    return doc


@router.post("/{student_id}/complete")
def complete_topic(student_id: str, payload: CompleteTopicRequest):
    """POST /journey-progress/STU001/complete"""
    return mark_topic_complete(
        student_id,
        payload.subject,
        payload.topicId,
        payload.stars,
    )