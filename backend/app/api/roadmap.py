from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.db.student_repository import complete_roadmap_chapter, ensure_student_roadmap
from app.services.roadmap_service import generate_ai_roadmap
from app.services.subject_plan_service import get_subject_plan

router = APIRouter(
    prefix="/roadmap",
    tags=["Roadmap"],
)


class CompleteChapterRequest(BaseModel):
    subject: str = Field(min_length=1, max_length=80)
    chapter: str | None = Field(default=None, max_length=160)


@router.get("/{student_id}/plan")
def get_student_roadmap_plan(
    student_id: str,
    subject: str | None = Query(
        default=None,
        description="Filter plan topics by subject, e.g. Physics",
        examples=["Physics"],
    ),
):
    """
    Return the saved MongoDB roadmap for a student.
    Pass ?subject=Physics to get only that subject's topics.
    Creates a starter roadmap when the student exists but has no plan yet.
    """
    if subject:
        # Ensure roadmap exists so subject filter can resolve topics
        ensure_student_roadmap(student_id)
        try:
            plan = get_subject_plan(student_id, subject)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        if plan is None:
            raise HTTPException(status_code=404, detail="Student not found")
        # Empty topics is a valid response (subject not on today's Home plan)
        return plan

    roadmap = ensure_student_roadmap(student_id)
    if roadmap is None:
        raise HTTPException(status_code=404, detail="Roadmap not found for student")
    return roadmap


@router.get("/{student_id}")
def roadmap(
    student_id: str,
    subject: str | None = Query(
        default=None,
        description="Optional: return only one subject's AI roadmap, e.g. Physics",
        examples=["Physics"],
    ),
):
    """Generate a subject-wise AI roadmap (Physics / Chemistry / Mathematics)."""
    return generate_ai_roadmap(student_id, subject=subject)


@router.post("/{student_id}/complete-chapter")
def complete_chapter(student_id: str, payload: CompleteChapterRequest):
    """
    Mark a roadmap chapter complete and unlock the next locked item.
    Used when a subject path hits 100% and the learner taps Done.
    """
    ensure_student_roadmap(student_id)
    try:
        return complete_roadmap_chapter(
            student_id,
            subject=payload.subject.strip(),
            chapter=(payload.chapter or "").strip() or None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
