import json
import os
import re

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise RuntimeError("GEMINI_API_KEY is not set in the environment")

client = genai.Client(api_key=API_KEY)

# Roadmap / decision engine model
MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-3.6-flash")
# Lighter model for live-class topic selection
TOPIC_MODEL_NAME = os.getenv("GEMINI_TOPIC_MODEL", "gemini-3.5-flash-lite")


def _extract_json_text(raw: str) -> str:
    """Strip markdown fences or surrounding prose so json.loads can parse the payload."""
    text = (raw or "").strip()
    if not text:
        return ""

    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text, re.IGNORECASE)
    if fenced:
        return fenced.group(1).strip()

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        return text[start : end + 1]

    return text


def _generate_json(prompt: str, *, model: str) -> str:
    """Call Gemini and return cleaned JSON text."""
    response = client.models.generate_content(
        model=model,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
        ),
    )

    raw = response.text or ""
    text = _extract_json_text(raw)

    if not text:
        finish = None
        if response.candidates:
            finish = getattr(response.candidates[0], "finish_reason", None)
        raise ValueError(
            f"Gemini returned an empty response (finish_reason={finish}). "
            "Check API quota, safety filters, or try again."
        )

    return text


def generate_roadmap(prompt: str) -> str:
    return _generate_json(prompt, model=MODEL_NAME)


def generate_related_topics(prompt: str) -> list[str]:
    """Ask Gemini for related topic names and parse the JSON list."""
    text = _generate_json(prompt, model=TOPIC_MODEL_NAME)

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ValueError("Gemini returned invalid JSON for related topics") from exc

    if isinstance(parsed, list):
        topics = parsed
    elif isinstance(parsed, dict):
        topics = (
            parsed.get("related_topics")
            or parsed.get("topics")
            or parsed.get("prerequisites")
        )
    else:
        raise ValueError("Gemini JSON must be an object or array")

    if not isinstance(topics, list):
        raise ValueError("Gemini JSON 'related_topics' must be a list")

    return [item.strip() for item in topics if isinstance(item, str) and item.strip()]


def generate_cyot_questions(prompt: str) -> dict:
    """Generate CYOT MCQ JSON via Gemini."""
    text = _generate_json(prompt, model=MODEL_NAME)
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ValueError("Gemini returned invalid JSON for CYOT questions") from exc

    if isinstance(parsed, list):
        return {"questions": parsed}
    if isinstance(parsed, dict):
        return parsed
    raise ValueError("Gemini CYOT JSON must be an object or array")
