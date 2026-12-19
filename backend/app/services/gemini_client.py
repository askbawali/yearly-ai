"""Official Google GenAI SDK wrapper with structured JSON validation, fallback, and error handling."""

from __future__ import annotations

import json
import re
import time
from typing import Type, TypeVar

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.config import settings

T = TypeVar("T", bound=BaseModel)

FALLBACK_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash",
]


class GeminiServiceError(Exception):
    """Structured error raised for Gemini configuration, network, API, or JSON issues."""

    def __init__(self, code: str, message: str, recovery_action: str, status_code: int = 502):
        super().__init__(message)
        self.code = code
        self.message = message
        self.recovery_action = recovery_action
        self.status_code = status_code


def is_gemini_configured() -> bool:
    """Return True when a non-placeholder GEMINI_API_KEY is available in backend env."""
    key = settings.gemini_api_key
    return bool(key and key != "your_gemini_api_key_here")


def _extract_json_payload(raw_text: str) -> str:
    """Strip optional markdown code fences before JSON parsing."""
    text = raw_text.strip()
    fence_match = re.match(r"^```(?:json)?\s*\n?(.*?)\n?```$", text, re.DOTALL | re.IGNORECASE)
    if fence_match:
        return fence_match.group(1).strip()
    return text


def _candidate_models() -> list[str]:
    primary = settings.gemini_model
    models = [primary]
    for m in FALLBACK_MODELS:
        if m not in models:
            models.append(m)
    return models


def _is_retryable_api_error(exc: genai_errors.APIError) -> bool:
    status = getattr(exc, "code", None)
    msg = str(exc).lower()
    return status in (404, 429, 500, 502, 503, 504) or any(
        token in msg for token in ("unavailable", "high demand", "quota", "rate", "not_found", "overloaded")
    )


def generate_structured_json(
    *,
    system_instruction: str,
    user_prompt: str,
    response_schema: Type[T],
    temperature: float = 0.2,
) -> T:
    """Call Google Gemini via official google-genai SDK with automatic transient fallback & JSON validation."""
    if not is_gemini_configured():
        raise GeminiServiceError(
            code="MISSING_API_KEY",
            message="Google Gemini API key is not configured on the backend server.",
            recovery_action=(
                "Set GEMINI_API_KEY in backend/.env (see backend/.env.example) and restart the backend server. "
                "Deterministic analytics, file uploads, and monthly metrics continue to work without an API key."
            ),
            status_code=503,
        )

    client = genai.Client(api_key=settings.gemini_api_key)
    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        temperature=temperature,
        response_mime_type="application/json",
        response_schema=response_schema,
    )

    models = _candidate_models()
    response = None
    last_api_error: genai_errors.APIError | None = None

    for idx, model_name in enumerate(models):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=user_prompt,
                config=config,
            )
            last_api_error = None
            break
        except genai_errors.APIError as exc:
            last_api_error = exc
            if _is_retryable_api_error(exc) and idx < len(models) - 1:
                time.sleep(0.6)
                continue
            break
        except (ConnectionError, TimeoutError, OSError) as exc:
            raise GeminiServiceError(
                code="NETWORK_ERROR",
                message=f"Network error while reaching Google Gemini API: {exc}",
                recovery_action="Check internet connectivity and outbound HTTPS access, then retry.",
                status_code=503,
            ) from exc
        except Exception as exc:
            raise GeminiServiceError(
                code="GEMINI_UNEXPECTED_ERROR",
                message=f"Unexpected failure communicating with Gemini: {exc}",
                recovery_action="Check backend logs and retry the operation.",
                status_code=502,
            ) from exc

    if last_api_error is not None:
        status = getattr(last_api_error, "code", None) or 502
        msg = str(last_api_error)
        lower_msg = msg.lower()
        if status in (401, 403) or "api key" in lower_msg or "permission" in lower_msg:
            raise GeminiServiceError(
                code="GEMINI_AUTH_ERROR",
                message=f"Gemini rejected the configured API key: {msg}",
                recovery_action="Verify that GEMINI_API_KEY in backend/.env is valid and has Gemini API access enabled.",
                status_code=401,
            ) from last_api_error
        if status == 429 or "quota" in lower_msg or "rate" in lower_msg:
            raise GeminiServiceError(
                code="GEMINI_RATE_LIMIT",
                message="Gemini API rate limit or quota exceeded across available models.",
                recovery_action="Wait a moment and retry, or check your Google AI Studio quota limits.",
                status_code=429,
            ) from last_api_error
        raise GeminiServiceError(
            code="GEMINI_API_ERROR",
            message=f"Gemini API returned an error: {msg}",
            recovery_action="Wait a few seconds for demand spikes to clear and click Retry.",
            status_code=502,
        ) from last_api_error

    raw_text = getattr(response, "text", None)
    if not raw_text or not str(raw_text).strip():
        raise GeminiServiceError(
            code="EMPTY_AI_RESPONSE",
            message="Gemini returned an empty response.",
            recovery_action="Click Regenerate to run the analysis again, or verify your dataset has readable entries.",
            status_code=502,
        )

    cleaned = _extract_json_payload(str(raw_text))
    try:
        parsed_obj = json.loads(cleaned)
        return response_schema.model_validate(parsed_obj)
    except (json.JSONDecodeError, ValidationError) as exc:
        raise GeminiServiceError(
            code="INVALID_AI_JSON",
            message=f"Gemini returned invalid or incomplete structured JSON: {exc}",
            recovery_action="Retry generating the insight. No fabricated fallback data was substituted.",
            status_code=502,
        ) from exc
