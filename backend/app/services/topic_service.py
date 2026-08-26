"""Business logic for live-class prerequisite / related topic recommendations."""

from __future__ import annotations

import logging
import os

from fastapi import HTTPException, status

from app.models.topic_models import (
    RelatedTopicsRequest,
    RelatedTopicsResponse,
    TopicDetail,
)
from app.prompts.prerequisite_prompt import build_prerequisite_prompt
from app.services import gemini_service
from app.services.topic_json_loader import TopicJsonLoader, get_topic_json_loader

logger = logging.getLogger(__name__)

MAX_RELATED_TOPICS = int(os.getenv("LLM_MAX_RELATED_TOPICS", "5"))


class TopicService:
    """Orchestrates catalog loading, Gemini selection, and topic hydration."""

    def __init__(self, json_loader: TopicJsonLoader | None = None) -> None:
        self._json_loader = json_loader or get_topic_json_loader()

    def get_related_topics(
        self,
        request: RelatedTopicsRequest,
    ) -> RelatedTopicsResponse:
        subject = request.subject.strip()
        topic_names = request.topic_names()

        topic_lookup = self._json_loader.get_topic_lookup(subject)
        available_topics = [item.topicName for item in topic_lookup.values()]

        prompt = build_prerequisite_prompt(
            subject=subject,
            topic=topic_names if len(topic_names) > 1 else topic_names[0],
            available_topics=available_topics,
            max_topics=MAX_RELATED_TOPICS,
        )

        try:
            related_names = gemini_service.generate_related_topics(prompt)
        except Exception as exc:
            logger.exception(
                "Gemini topic recommendation failed subject=%s topic=%s",
                subject,
                topic_names,
            )
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=str(exc) or "LLM recommendation failed",
            ) from exc

        related_topics = self._hydrate_related_topics(
            related_names=related_names,
            topic_lookup=topic_lookup,
            requested_topics=topic_names,
        )

        logger.info(
            "Related topics ready subject=%s topic=%s count=%d",
            subject,
            topic_names,
            len(related_topics),
        )

        return RelatedTopicsResponse(
            subject=subject,
            requested_topic=request.topic,
            related_topics=related_topics,
        )

    def _hydrate_related_topics(
        self,
        *,
        related_names: list[str],
        topic_lookup: dict[str, TopicDetail],
        requested_topics: list[str],
    ) -> list[TopicDetail]:
        requested_keys = {name.strip().lower() for name in requested_topics}
        hydrated: list[TopicDetail] = []
        seen: set[str] = set()

        for name in related_names:
            key = name.strip().lower()
            if not key or key in requested_keys:
                continue
            detail = topic_lookup.get(key)
            if detail is None:
                logger.warning("Dropping topic not in catalog: %s", name)
                continue
            if detail.topicId in seen:
                continue
            seen.add(detail.topicId)
            hydrated.append(detail)
            if len(hydrated) >= MAX_RELATED_TOPICS:
                break

        return hydrated


def get_topic_service() -> TopicService:
    return TopicService(get_topic_json_loader())
