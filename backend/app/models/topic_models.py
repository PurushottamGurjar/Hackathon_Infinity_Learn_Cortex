"""Pydantic models for live-class prerequisite topic recommendations."""

from __future__ import annotations

from typing import Optional, Union

from pydantic import BaseModel, Field, field_validator


class RelatedTopicsRequest(BaseModel):
    """Request body for prerequisite / related topic recommendations."""

    subject: str = Field(
        ...,
        min_length=1,
        examples=["Physics"],
    )
    topic: Union[str, list[str]] = Field(
        ...,
        examples=["Blocks on Smooth and Rough Surfaces"],
    )

    @field_validator("topic", mode="before")
    @classmethod
    def normalize_topic(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned:
                raise ValueError("topic must not be empty")
            return cleaned
        if isinstance(value, list):
            topics = [str(item).strip() for item in value if str(item).strip()]
            if not topics:
                raise ValueError("topic must contain at least one non-empty value")
            return topics
        raise ValueError("topic must be a string or an array of strings")

    def topic_names(self) -> list[str]:
        if isinstance(self.topic, str):
            return [self.topic]
        return list(self.topic)


class GetSubjectDataRequest(BaseModel):
    """Request body for self-learn subject / topic catalog lookup."""

    subject: str = Field(..., min_length=1, examples=["Physics"])
    topic: Optional[Union[str, list[str]]] = Field(
        default=None,
        examples=["Blocks on Smooth and Rough Surfaces"],
    )

    @field_validator("topic", mode="before")
    @classmethod
    def normalize_topic(cls, value: object) -> object:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        if isinstance(value, list):
            topics = [str(item).strip() for item in value if str(item).strip()]
            return topics or None
        return value


class TopicVideo(BaseModel):
    """Video metadata attached to a catalog topic."""

    platform: Optional[str] = None
    title: Optional[str] = None
    channel: Optional[str] = None
    url: Optional[str] = None


class TopicMCQ(BaseModel):
    """Multiple-choice question attached to a catalog topic."""

    question: str
    options: list[str] = Field(default_factory=list)
    correctAnswer: str
    solution: Optional[str] = None


class TopicDetail(BaseModel):
    """Full topic object matching the subject JSON catalog shape."""

    topicId: str
    topicName: str
    topicOrder: Optional[int] = None
    learningObjective: Optional[str] = None
    keywords: list[str] = Field(default_factory=list)
    prerequisites: list[str] = Field(default_factory=list)
    video: Optional[TopicVideo] = None
    mcqs: list[TopicMCQ] = Field(default_factory=list)
    chapterId: Optional[str] = None
    chapterName: Optional[str] = None


class RelatedTopicsResponse(BaseModel):
    """API response containing full catalog objects for related topics."""

    subject: str
    requested_topic: Union[str, list[str]]
    related_topics: list[TopicDetail] = Field(
        default_factory=list,
        description="Full topic objects selected as prerequisites / related topics",
    )
