"""Self-learn subject catalog APIs."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter

from app.models.topic_models import GetSubjectDataRequest, TopicDetail
from app.services.topic_json_loader import get_topic_json_loader

router = APIRouter(prefix="/selflearn", tags=["Self Learn"])


@router.post(
    "/get-subject-data",
    summary="Get subject catalog or selected topic data",
)
def get_subject_data(payload: GetSubjectDataRequest) -> dict[str, Any]:
    loader = get_topic_json_loader()

    if payload.topic is None:
        return loader.load_subject_data(payload.subject)

    topic_names = (
        [payload.topic] if isinstance(payload.topic, str) else list(payload.topic)
    )
    topics: list[TopicDetail] = loader.get_topics_by_names(
        payload.subject,
        topic_names,
    )
    return {
        "subject": payload.subject,
        "topics": [topic.model_dump() for topic in topics],
    }
