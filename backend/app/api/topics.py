"""Live-class prerequisite topic recommendation routes."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, status

from app.models.topic_models import RelatedTopicsRequest, RelatedTopicsResponse
from app.services.topic_service import TopicService, get_topic_service

logger = logging.getLogger(__name__)

# Prefixed without /api so Vite's /api → strip rewrite proxies correctly.
router = APIRouter(prefix="/topics", tags=["Live Class Topics"])


@router.post(
    "/related",
    response_model=RelatedTopicsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get prerequisite and related topics for a live-class topic",
)
def get_related_topics(
    payload: RelatedTopicsRequest,
    service: TopicService = Depends(get_topic_service),
) -> RelatedTopicsResponse:
    """Recommend prerequisite / related topics using subject JSON + Gemini.

    - ``400`` if the subject is unsupported
    - ``500`` if the LLM call or parsing fails
    """
    logger.info(
        "POST /topics/related subject=%s topic=%s",
        payload.subject,
        payload.topic,
    )
    return service.get_related_topics(payload)
