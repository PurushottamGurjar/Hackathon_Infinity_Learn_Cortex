from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr, Field

from app.db.user_repository import (
    authenticate_user,
    create_user,
    find_user_by_phone,
    normalize_phone,
)

router = APIRouter(prefix="/auth", tags=["Auth"])

# Hackathon / demo OTP — always accepts this code
DEMO_OTP = "1111"


class SignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    phone: str | None = Field(default=None, max_length=20)
    grade: str = Field(default="Class 12", min_length=2, max_length=40)
    stream: str = Field(default="JEE", min_length=2, max_length=40)
    targetRank: int = Field(default=1000, ge=1, le=500000)
    targetExam: str = Field(default="JEE Advanced", min_length=2, max_length=60)
    dailyStudyHours: int = Field(default=2, ge=1, le=10)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class CheckPhoneRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=20)


class CheckPhoneResponse(BaseModel):
    exists: bool
    phone: str
    studentId: str | None = None
    name: str | None = None
    course: str | None = None
    stream: str | None = None


class VerifyOtpRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=20)
    otp: str = Field(min_length=4, max_length=6)


class AuthResponse(BaseModel):
    user: dict
    message: str


@router.post("/check-phone", response_model=CheckPhoneResponse)
def check_phone(payload: CheckPhoneRequest):
    """Return whether an account already exists for this phone number."""
    normalized = normalize_phone(payload.phone)
    if not normalized:
        raise HTTPException(status_code=400, detail="Invalid phone number")

    user = find_user_by_phone(normalized)
    if not user:
        return CheckPhoneResponse(exists=False, phone=normalized)

    return CheckPhoneResponse(
        exists=True,
        phone=normalized,
        studentId=user.get("studentId"),
        name=user.get("name"),
        course=user.get("stream") or user.get("course"),
        stream=user.get("stream") or user.get("course"),
    )


class VerifyOtpResponse(BaseModel):
    valid: bool
    exists: bool
    user: dict | None = None
    message: str


@router.post("/signup", response_model=AuthResponse)
def signup(payload: SignupRequest):
    try:
        user = create_user(
            payload.name,
            payload.email,
            payload.password,
            phone=payload.phone,
            grade=payload.grade,
            stream=payload.stream,
            target_rank=payload.targetRank,
            target_exam=payload.targetExam,
            daily_study_hours=payload.dailyStudyHours,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    return AuthResponse(user=user, message="Account created successfully")


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest):
    user = authenticate_user(payload.email, payload.password)
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    return AuthResponse(user=user, message="Login successful")


@router.post("/verify-otp", response_model=VerifyOtpResponse)
def verify_otp(payload: VerifyOtpRequest):
    """Validate demo OTP and look up an existing user by phone."""
    otp = "".join(ch for ch in payload.otp if ch.isdigit())
    if otp != DEMO_OTP:
        raise HTTPException(status_code=401, detail="Invalid OTP")

    normalized = normalize_phone(payload.phone)
    user = find_user_by_phone(normalized or payload.phone)
    if user is None:
        return VerifyOtpResponse(
            valid=True,
            exists=False,
            user=None,
            message="OTP verified. Complete signup to continue.",
        )

    return VerifyOtpResponse(
        valid=True,
        exists=True,
        user=user,
        message="Login successful",
    )
