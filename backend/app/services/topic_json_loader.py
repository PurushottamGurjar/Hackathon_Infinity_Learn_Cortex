"""Load and parse live-class subject topic catalogs from local JSON files."""

from __future__ import annotations

import json
import logging
from functools import lru_cache
from pathlib import Path
from typing import Any

from fastapi import HTTPException, status

from app.models.topic_models import TopicDetail, TopicMCQ, TopicVideo

logger = logging.getLogger(__name__)

SUBJECT_FILE_MAP: dict[str, str] = {
    "physics": "physics.json",
    "biology": "biology.json",
    "chemistry": "chemistry.json",
    "maths": "maths.json",
    "math": "maths.json",
    "mathematics": "maths.json",
}

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


class TopicJsonLoader:
    """Loads subject JSON catalogs and extracts topic names / full objects."""

    def __init__(self, data_dir: Path | None = None) -> None:
        self._data_dir = data_dir or DATA_DIR

    @property
    def supported_subjects(self) -> list[str]:
        return sorted(key.title() for key in SUBJECT_FILE_MAP)

    def normalize_subject(self, subject: str) -> str:
        return subject.strip().lower()

    def get_file_path(self, subject: str) -> Path:
        key = self.normalize_subject(subject)
        filename = SUBJECT_FILE_MAP.get(key)
        if filename is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Unsupported subject '{subject}'. "
                    f"Supported subjects: {', '.join(self.supported_subjects)}"
                ),
            )
        path = self._data_dir / filename
        if not path.exists():
            logger.error("Subject data file missing: %s", path)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Data file for subject '{subject}' is missing",
            )
        return path

    def load_subject_data(self, subject: str) -> dict[str, Any]:
        path = self.get_file_path(subject)
        try:
            with path.open(encoding="utf-8") as handle:
                data = json.load(handle)
        except json.JSONDecodeError as exc:
            logger.exception("Invalid JSON in %s", path)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Invalid data file for subject '{subject}'",
            ) from exc

        if not isinstance(data, dict):
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Unexpected data format for subject '{subject}'",
            )
        return data

    def _resolve_subject_block(
        self,
        subject_data: dict[str, Any],
        subject: str | None = None,
    ) -> dict[str, Any]:
        subjects = subject_data.get("subjects")
        if isinstance(subjects, list) and subjects:
            if subject:
                key = self.normalize_subject(subject)
                for block in subjects:
                    if not isinstance(block, dict):
                        continue
                    subject_id = str(block.get("subjectId", "")).strip().lower()
                    subject_name = str(block.get("subjectName", "")).strip().lower()
                    if key in {subject_id, subject_name}:
                        return block
            first = subjects[0]
            if isinstance(first, dict):
                return first
        return subject_data

    def get_topic_details(self, subject: str) -> list[TopicDetail]:
        data = self.load_subject_data(subject)
        catalog = self._resolve_subject_block(data, subject)
        details: list[TopicDetail] = []
        seen_ids: set[str] = set()

        chapters = catalog.get("chapters", [])
        if not isinstance(chapters, list):
            chapters = []

        for chapter in chapters:
            if not isinstance(chapter, dict):
                continue
            chapter_id = chapter.get("chapterId")
            chapter_name = chapter.get("chapterName")
            for topic in chapter.get("topics", []) or []:
                if not isinstance(topic, dict):
                    continue
                topic_id = topic.get("topicId")
                topic_name = topic.get("topicName") or topic.get("name")
                if not isinstance(topic_id, str) or not isinstance(topic_name, str):
                    continue
                if topic_id in seen_ids:
                    continue
                seen_ids.add(topic_id)

                video_raw = topic.get("video")
                video = None
                if isinstance(video_raw, dict):
                    video = TopicVideo(
                        platform=video_raw.get("platform"),
                        title=video_raw.get("title"),
                        channel=video_raw.get("channel"),
                        url=video_raw.get("url"),
                    )

                mcqs: list[TopicMCQ] = []
                for mcq in topic.get("mcqs", []) or []:
                    if not isinstance(mcq, dict):
                        continue
                    question = mcq.get("question")
                    correct = mcq.get("correctAnswer")
                    if not isinstance(question, str) or not isinstance(correct, str):
                        continue
                    options = mcq.get("options") or []
                    if not isinstance(options, list):
                        options = []
                    mcqs.append(
                        TopicMCQ(
                            question=question,
                            options=[str(o) for o in options],
                            correctAnswer=correct,
                            solution=mcq.get("solution"),
                        )
                    )

                prerequisites = topic.get("prerequisites") or []
                if not isinstance(prerequisites, list):
                    prerequisites = []
                keywords = topic.get("keywords") or []
                if not isinstance(keywords, list):
                    keywords = []

                details.append(
                    TopicDetail(
                        topicId=topic_id,
                        topicName=topic_name,
                        topicOrder=topic.get("topicOrder"),
                        learningObjective=topic.get("learningObjective"),
                        keywords=[str(k) for k in keywords],
                        prerequisites=[str(p) for p in prerequisites if p],
                        video=video,
                        mcqs=mcqs,
                        chapterId=str(chapter_id) if chapter_id else None,
                        chapterName=str(chapter_name) if chapter_name else None,
                    )
                )

        if not details:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="No topics found in subject data file",
            )
        return details

    def get_topic_lookup(self, subject: str) -> dict[str, TopicDetail]:
        return {
            item.topicName.strip().lower(): item
            for item in self.get_topic_details(subject)
        }

    def get_topics_by_names(
        self,
        subject: str,
        topic_names: list[str],
    ) -> list[TopicDetail]:
        lookup = self.get_topic_lookup(subject)
        matched: list[TopicDetail] = []
        seen: set[str] = set()

        for name in topic_names:
            key = name.strip().lower()
            if not key or key in seen:
                continue
            topic = lookup.get(key)
            if topic is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Topic not found for subject '{subject}': {name}",
                )
            seen.add(key)
            matched.append(topic)

        return matched


@lru_cache
def get_topic_json_loader() -> TopicJsonLoader:
    return TopicJsonLoader()
