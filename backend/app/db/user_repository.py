from datetime import datetime, timezone
from typing import Any

import bcrypt
from pymongo.errors import DuplicateKeyError

from app.db.mongo import get_users_collection
from app.db.student_repository import (
    create_starter_roadmap,
    create_student_profile,
    next_student_id,
)

# Demo login for seeded student STU001
STU001_EMAIL = "stu001@infinitylearn.com"
STU001_PASSWORD = "STU001@123"
STU001_STUDENT_ID = "STU001"


def _strip_id(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    if not doc:
        return None
    payload = dict(doc)
    payload.pop("_id", None)
    payload.pop("passwordHash", None)
    # Expose course (JEE / NEET) for clients / localStorage
    stream = payload.get("stream") or payload.get("course")
    if stream:
        payload["stream"] = stream
        payload["course"] = stream
    return payload


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(
            password.encode("utf-8"),
            password_hash.encode("utf-8"),
        )
    except (ValueError, TypeError):
        return False


def find_user_by_email(email: str) -> dict[str, Any] | None:
    return get_users_collection().find_one({"email": email.strip().lower()})


def _phone_lookup_candidates(phone: str) -> list[str]:
    """Normalize a phone into common stored variants for lookup."""
    raw = (phone or "").strip()
    digits = "".join(ch for ch in raw if ch.isdigit())
    candidates: list[str] = []
    if raw:
        candidates.append(raw)
    if digits:
        candidates.append(digits)
        candidates.append(f"+{digits}")
        if digits.startswith("91") and len(digits) >= 12:
            local = digits[2:]
            candidates.extend([local, f"+91{local}", f"91{local}"])
        elif len(digits) == 10:
            candidates.extend([f"+91{digits}", f"91{digits}"])
    # preserve order, drop empties/dupes
    seen: set[str] = set()
    out: list[str] = []
    for c in candidates:
        if c and c not in seen:
            seen.add(c)
            out.append(c)
    return out


def normalize_phone(phone: str | None) -> str | None:
    """Normalize to +91XXXXXXXXXX when possible."""
    if not phone:
        return None
    digits = "".join(ch for ch in str(phone) if ch.isdigit())
    if len(digits) == 10:
        return f"+91{digits}"
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    if len(digits) > 10:
        return f"+{digits}"
    cleaned = str(phone).strip()
    return cleaned or None


def find_user_by_phone(phone: str) -> dict[str, Any] | None:
    """Match phone across common stored formats (+91… / 91… / 10-digit)."""
    candidates = _phone_lookup_candidates(phone)
    normalized = normalize_phone(phone)
    if normalized:
        for c in _phone_lookup_candidates(normalized):
            if c not in candidates:
                candidates.append(c)
    if not candidates:
        return None
    # Always strip Mongo ObjectId — otherwise FastAPI JSON encode fails (500)
    return _strip_id(get_users_collection().find_one({"phone": {"$in": candidates}}))


def phone_account_exists(phone: str) -> bool:
    return find_user_by_phone(phone) is not None


def create_user(
    name: str,
    email: str,
    password: str,
    *,
    student_id: str | None = None,
    goal: str | None = None,
    streak: int = 0,
    phone: str | None = None,
    grade: str = "Class 12",
    stream: str = "JEE",
    target_rank: int = 1000,
    target_exam: str = "JEE Advanced",
    daily_study_hours: int = 2,
    create_profile: bool = True,
) -> dict[str, Any]:
    normalized_email = email.strip().lower()
    allocated_id = student_id or next_student_id()
    hours = max(1, min(10, int(daily_study_hours or 2)))
    goal_label = goal or f"{target_exam} - Rank target {int(target_rank)}"

    doc: dict[str, Any] = {
        "name": name.strip(),
        "email": normalized_email,
        "passwordHash": hash_password(password),
        "studentId": allocated_id,
        "goal": goal_label,
        "grade": grade,
        "stream": stream,
        "targetRank": int(target_rank),
        "targetExam": target_exam,
        "dailyStudyHours": hours,
        "streak": streak,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    if phone:
        doc["phone"] = normalize_phone(phone) or phone.strip()

    try:
        result = get_users_collection().insert_one(doc)
    except DuplicateKeyError as exc:
        raise ValueError("Email already registered") from exc

    if create_profile:
        create_student_profile(
            student_id=allocated_id,
            name=name,
            email=normalized_email,
            phone=phone,
            grade=grade,
            stream=stream,
            target_rank=target_rank,
            target_exam=target_exam,
            daily_study_hours=hours,
        )
        create_starter_roadmap(
            student_id=allocated_id,
            stream=stream,
            target_rank=target_rank,
            target_exam=target_exam,
            daily_study_hours=hours,
        )

    created = get_users_collection().find_one({"_id": result.inserted_id})
    return _strip_id(created) or {
        "name": doc["name"],
        "email": doc["email"],
        "goal": doc["goal"],
        "streak": doc["streak"],
        "studentId": allocated_id,
        "grade": grade,
        "stream": stream,
        "targetRank": int(target_rank),
        "targetExam": target_exam,
        "dailyStudyHours": hours,
        "createdAt": doc["createdAt"],
    }


def upsert_demo_stu001_user() -> dict[str, Any]:
    """Ensure STU001 has login credentials in the users collection."""
    collection = get_users_collection()
    email = STU001_EMAIL
    existing = collection.find_one({"email": email})
    password_hash = hash_password(STU001_PASSWORD)
    payload = {
        "name": "Rahul Sharma",
        "email": email,
        "passwordHash": password_hash,
        "studentId": STU001_STUDENT_ID,
        "goal": "JEE Advanced - Rank target 1000",
        "grade": "Class 12",
        "stream": "JEE",
        "targetRank": 1000,
        "targetExam": "JEE Advanced",
        "phone": "+919876543210",
        "streak": 18,
        "updatedAt": datetime.now(timezone.utc).isoformat(),
    }

    if existing:
        collection.update_one(
            {"email": email},
            {
                "$set": {
                    "name": payload["name"],
                    "passwordHash": password_hash,
                    "studentId": STU001_STUDENT_ID,
                    "goal": payload["goal"],
                    "grade": payload["grade"],
                    "stream": payload["stream"],
                    "targetRank": payload["targetRank"],
                    "targetExam": payload["targetExam"],
                    "phone": payload["phone"],
                    "streak": payload["streak"],
                    "updatedAt": payload["updatedAt"],
                }
            },
        )
    else:
        payload["createdAt"] = datetime.now(timezone.utc).isoformat()
        collection.insert_one(payload)

    return _strip_id(collection.find_one({"email": email})) or {
        "name": payload["name"],
        "email": email,
        "studentId": STU001_STUDENT_ID,
        "goal": payload["goal"],
        "streak": payload["streak"],
    }


def authenticate_user(email: str, password: str) -> dict[str, Any] | None:
    user = find_user_by_email(email)
    if not user:
        return None
    if not verify_password(password, user.get("passwordHash", "")):
        return None
    return _strip_id(user)
