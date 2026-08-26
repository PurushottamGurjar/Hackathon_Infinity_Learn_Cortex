from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.live_class_service import find_weak_prerequisites

router = APIRouter(prefix="/live-class", tags=["Live Class"])


class WeakPrerequisitesRequest(BaseModel):
    studentId: str = Field(min_length=1, examples=["STU001"])
    liveClassTopic: str = Field(min_length=1, examples=["Projectile Motion"])
    prerequisites: list[str] = Field(
        min_length=1,
        examples=[["Vectors", "Kinematics", "Trigonometry"]],
    )


@router.post("/weak-prerequisites")
def get_weak_prerequisites(payload: WeakPrerequisitesRequest):
    """
    Pass a live-class topic + its prerequisites.
    Returns which of those prerequisites are weak for the student.
    """
    result = find_weak_prerequisites(
        student_id=payload.studentId,
        live_class_topic=payload.liveClassTopic,
        prerequisites=payload.prerequisites,
    )

    if result is None:
        raise HTTPException(status_code=404, detail="Student not found")

    return result
