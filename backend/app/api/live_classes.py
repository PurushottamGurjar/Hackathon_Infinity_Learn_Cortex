"""Live class scheduling and student-portal listing APIs."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query, status

from app.db.live_class_repository import (
    create_live_class,
    get_live_class_by_id,
    list_live_classes,
)
from app.models.live_class_models import (
    LiveClass,
    ScheduleClassRequest,
    ScheduleClassResponse,
)

router = APIRouter(prefix="/live-classes", tags=["Live Classes"])


@router.post(
    "/schedule-class",
    response_model=ScheduleClassResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Schedule a live class",
)
def schedule_class(payload: ScheduleClassRequest) -> ScheduleClassResponse:
    """Store a new live class in MongoDB and return its classId."""
    try:
        created = create_live_class(payload)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to schedule class: {exc}",
        ) from exc

    return ScheduleClassResponse(
        success=True,
        message="Class scheduled successfully.",
        classId=created["classId"],
    )


@router.get(
    "",
    response_model=list[LiveClass],
    summary="List live classes (student portal)",
)
def get_live_classes(
    subject: Optional[str] = Query(
        default=None,
        description="Filter by subject, e.g. Physics",
    ),
    teacherId: Optional[str] = Query(
        default=None,
        description="Filter by teacher id",
    ),
    upcomingOnly: bool = Query(
        default=True,
        description="If true, return only classes scheduled in the future",
    ),
    limit: int = Query(default=50, ge=1, le=200),
) -> list[LiveClass]:
    """Return scheduled live classes for the student portal."""
    classes = list_live_classes(
        subject=subject,
        teacher_id=teacherId,
        upcoming_only=upcomingOnly,
        limit=limit,
    )
    return [LiveClass.model_validate(item) for item in classes]


@router.get(
    "/{class_id}",
    response_model=LiveClass,
    summary="Get a live class by id",
)
def get_live_class(class_id: str) -> LiveClass:
    """Return a single live class document."""
    document = get_live_class_by_id(class_id)
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Live class not found: {class_id}",
        )
    return LiveClass.model_validate(document)
