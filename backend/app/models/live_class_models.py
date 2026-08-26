"""Pydantic models for live class scheduling."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class ScheduleClassRequest(BaseModel):
    """Payload to schedule a new live class."""

    subject: str = Field(..., min_length=1, examples=["Physics"])
    chapterName: str = Field(..., min_length=1, examples=["Kinematics"])
    topicName: str = Field(..., min_length=1, examples=["Projectile Motion"])
    subTopics: list[str] = Field(default_factory=list)
    teacherName: str = Field(..., min_length=1, examples=["Purushottam Gurjar"])
    teacherId: str = Field(..., min_length=1, examples=["teacher_123"])
    zoomLink: str = Field(..., min_length=1, examples=["https://zoom.us/j/123456789"])
    imageUrl: Optional[str] = Field(
        default=None,
        examples=["https://cdn.app.com/images/projectile.jpg"],
    )
    scheduledAt: datetime = Field(
        ...,
        examples=["2026-08-05T18:00:00+05:30"],
    )
    durationMinutes: int = Field(..., gt=0, examples=[90])


class ScheduleClassResponse(BaseModel):
    """Response after successfully scheduling a live class."""

    success: bool = True
    message: str = "Class scheduled successfully."
    classId: str


class LiveClass(BaseModel):
    """Full live class document returned to clients (e.g. student portal)."""

    classId: str
    subject: str
    chapterName: str
    topicName: str
    subTopics: list[str] = Field(default_factory=list)
    teacherName: str
    teacherId: str
    zoomLink: str
    imageUrl: Optional[str] = None
    scheduledAt: datetime
    durationMinutes: int
    status: str = "scheduled"
    createdAt: Optional[datetime] = None
