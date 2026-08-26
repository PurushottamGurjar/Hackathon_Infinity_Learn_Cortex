"""Prompt builders for prerequisite / related-topic recommendation."""

from __future__ import annotations

import json


def build_prerequisite_prompt(
    *,
    subject: str,
    topic: str | list[str],
    available_topics: list[str],
    max_topics: int = 5,
) -> str:
    """Build a single prompt string for Gemini generate_content."""
    topics_payload = json.dumps(available_topics, ensure_ascii=False, indent=2)
    topic_names = [topic] if isinstance(topic, str) else list(topic)
    requested_display = (
        topic_names[0]
        if len(topic_names) == 1
        else json.dumps(topic_names, ensure_ascii=False)
    )

    return f"""You are an expert academic curriculum advisor.
Your job is to recommend prerequisite and closely related topics for a live class.

STRICT RULES:
1. You MUST select topics ONLY from the provided available topics list.
2. NEVER invent, rename, or create new topics.
3. Prefer true prerequisites first, then closely related topics.
4. Return a maximum of {max_topics} topics.
5. Respond with VALID JSON only — no markdown, no commentary.
6. JSON schema:
{{
  "related_topics": ["Topic A", "Topic B"]
}}

Subject: {subject}
Requested topic(s): {requested_display}

Available topics (select ONLY from this list):
{topics_payload}

Instructions:
- Return ONLY the most relevant prerequisite and closely related topics for the requested topic(s).
- Topics must appear exactly as written in the available topics list.
- Do not include any of the requested topic(s) themselves in the result.
- Limit the result to at most {max_topics} topics.
- Return JSON only.
"""
