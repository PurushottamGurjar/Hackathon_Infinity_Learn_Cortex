from fastapi import APIRouter

from app.db.mongo import get_db

router = APIRouter(tags=["Health"])


@router.get("/")
def home():
    return {
        "message": "Infinity Learn Cortex API Running"
    }


@router.get("/health")
def health():
    mongo_status = "disconnected"
    try:
        get_db().client.admin.command("ping")
        mongo_status = "connected"
    except Exception:
        mongo_status = "error"

    return {
        "status": "Healthy",
        "mongo": mongo_status,
    }