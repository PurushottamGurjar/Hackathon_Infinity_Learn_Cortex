"""Quiz module API — weekly / monthly / ILTS / chapter / CYOT tests."""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.services.cyot_service import (
    create_cyot_test,
    list_cyot_attempted,
    list_cyot_meta,
    start_cyot_test,
)
from app.services.quiz_service import (
    get_quiz_by_chapter,
    list_quiz_catalog,
    list_quiz_chapters,
    start_quiz,
    submit_quiz,
)

router = APIRouter(prefix="/quiz", tags=["Quiz"])


class QuizAnswerItem(BaseModel):
    questionId: str = Field(min_length=1, examples=["Q101"])
    selectedAnswer: str = Field(min_length=1, examples=["A"])


class QuizSubmitRequest(BaseModel):
    studentId: str = Field(min_length=1, examples=["STU001"])
    answers: list[QuizAnswerItem] = Field(min_length=1)
    quizId: str | None = Field(default=None, examples=["WQ-PHY-W12"])
    quizType: str | None = Field(default=None, examples=["weekly"])


class CyotCreateRequest(BaseModel):
    studentId: str = Field(min_length=1, examples=["STU001"])
    subjects: list[str] = Field(min_length=1, examples=[["Physics", "Chemistry"]])
    chapters: list[str] = Field(min_length=1, examples=[["Kinematics", "Vectors"]])
    durationMinutes: int = Field(default=15, ge=5, le=180)
    questionCount: int = Field(default=10, ge=1, le=25)


@router.get("/catalog")
def get_catalog(type: str | None = Query(default=None, alias="type")):
    return list_quiz_catalog(quiz_type=type)


@router.get("/chapters")
def get_chapters():
    return {"chapters": list_quiz_chapters()}


@router.get("/cyot/meta")
def get_cyot_meta(studentId: str | None = None):
    """Subjects, chapters, weak concepts for CYOT wizard."""
    return list_cyot_meta(student_id=studentId)


@router.get("/cyot/attempted")
def get_cyot_attempted(studentId: str = Query(min_length=1)):
    return {"tests": list_cyot_attempted(studentId)}


@router.post("/cyot/create")
def post_cyot_create(payload: CyotCreateRequest):
    """
    Create a CYOT: LLM generates concept-tagged MCQs (prioritizing weak concepts),
    stores them for grading, returns questions (answers hidden).
    """
    try:
        result = create_cyot_test(
            student_id=payload.studentId,
            subjects=payload.subjects,
            chapters=payload.chapters,
            duration_minutes=payload.durationMinutes,
            question_count=payload.questionCount,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to generate CYOT questions: {exc}",
        ) from exc

    if result is None:
        raise HTTPException(status_code=404, detail="Student not found")
    return result


@router.get("/cyot/start/{quiz_id}")
def get_cyot_start(quiz_id: str):
    quiz = start_cyot_test(quiz_id)
    if quiz is None:
        raise HTTPException(status_code=404, detail="CYOT not found")
    return quiz


@router.get("/start/{quiz_id}")
def get_start_quiz(quiz_id: str):
    try:
        if quiz_id.upper().startswith("CYOT"):
            quiz = start_cyot_test(quiz_id)
        else:
            quiz = start_quiz(quiz_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if quiz is None:
        raise HTTPException(status_code=404, detail="Quiz not found or has no questions")
    return quiz


@router.get("/chapter/{chapter}")
def get_quiz_chapter(chapter: str, limit: int = 3):
    if limit < 1 or limit > 20:
        raise HTTPException(status_code=400, detail="limit must be between 1 and 20")

    quiz = get_quiz_by_chapter(chapter, limit=limit)
    if quiz is None:
        raise HTTPException(status_code=404, detail="No questions found for chapter")
    return quiz


@router.get("/{chapter}")
def get_quiz_legacy(chapter: str, limit: int = 3):
    if chapter in {"catalog", "chapters", "start", "submit", "chapter", "cyot"}:
        raise HTTPException(status_code=404, detail="Not found")

    if limit < 1 or limit > 20:
        raise HTTPException(status_code=400, detail="limit must be between 1 and 20")

    quiz = get_quiz_by_chapter(chapter, limit=limit)
    if quiz is None:
        raise HTTPException(status_code=404, detail="No questions found for chapter")
    return quiz


@router.post("/submit")
def post_submit_quiz(payload: QuizSubmitRequest):
    try:
        result = submit_quiz(
            student_id=payload.studentId,
            answers=[a.model_dump() for a in payload.answers],
            quiz_id=payload.quizId,
            quiz_type=payload.quizType,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if result is None:
        raise HTTPException(status_code=404, detail="Student not found")

    return result
