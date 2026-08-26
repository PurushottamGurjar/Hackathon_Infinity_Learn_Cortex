from fastapi import APIRouter, HTTPException

from app.services.coach_service import build_personalized_coach
from app.services.decision_engine import generate_recommendation

router = APIRouter(
    prefix="/recommendations",
    tags=["Recommendations"],
)


@router.get("/{student_id}/coach")
def personalized_coach(student_id: str):
    """Full Personalized Learning coach board payload for the UI."""
    coach = build_personalized_coach(student_id)
    if coach is None:
        raise HTTPException(status_code=404, detail="Student not found")
    return coach


@router.get("/{student_id}")
def recommendation(student_id: str):
    return generate_recommendation(student_id)
