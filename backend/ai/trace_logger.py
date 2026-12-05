"""AI trace logging for SmartKhaata-AI extraction, OCR, voice, matching, and risk checks."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from utils.json_store import read_json, write_json

AI_TRACES_FILE = "ai_traces.json"


class TokenUsage(BaseModel):
    """LLM token usage metadata."""

    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0


class AITraceEntry(BaseModel):
    """Single AI execution trace record."""

    trace_id: str
    timestamp: str
    stage: str
    customer_id: Optional[str] = None
    input: Any
    extracted_output: Any
    confidence_score: float = Field(default=0.0, ge=0.0, le=1.0)
    model_name: str
    model_response: Any = None
    token_usage: TokenUsage = Field(default_factory=TokenUsage)


def extract_token_usage(response: Any) -> TokenUsage:
    """Safely extract token usage counts from a google-genai response object."""
    usage = getattr(response, "usage_metadata", None)
    if usage is None:
        return TokenUsage()
    prompt_tokens = int(getattr(usage, "prompt_token_count", 0) or 0)
    completion_tokens = int(getattr(usage, "candidates_token_count", 0) or 0)
    total_tokens = int(getattr(usage, "total_token_count", 0) or (prompt_tokens + completion_tokens))
    return TokenUsage(
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens,
        total_tokens=total_tokens,
    )


def log_trace(
    *,
    stage: str,
    input_data: Any,
    extracted_output: Any,
    confidence_score: float,
    model_name: str,
    model_response: Any = None,
    token_usage: Optional[TokenUsage | Dict[str, Any]] = None,
    customer_id: Optional[str] = None,
) -> AITraceEntry:
    """Append an AI trace entry to backend/data/ai_traces.json."""
    if isinstance(token_usage, dict):
        usage_model = TokenUsage(**token_usage)
    elif token_usage is not None:
        usage_model = token_usage
    else:
        usage_model = TokenUsage()

    clamped_confidence = max(0.0, min(1.0, round(float(confidence_score), 4)))
    entry = AITraceEntry(
        trace_id=f"TRACE-{uuid.uuid4().hex[:10].upper()}",
        timestamp=datetime.now(timezone.utc).isoformat(),
        stage=stage,
        customer_id=customer_id,
        input=input_data,
        extracted_output=extracted_output,
        confidence_score=clamped_confidence,
        model_name=model_name,
        model_response=model_response,
        token_usage=usage_model,
    )

    traces = read_json(AI_TRACES_FILE, default=[])
    traces.append(entry.model_dump(mode="json"))
    write_json(AI_TRACES_FILE, traces)
    return entry


def get_traces(
    limit: int = 50,
    stage: Optional[str] = None,
    customer_id: Optional[str] = None,
) -> List[AITraceEntry]:
    """Return recent AI trace entries ordered newest-first."""
    raw_traces: List[Dict[str, Any]] = read_json(AI_TRACES_FILE, default=[])
    filtered: List[AITraceEntry] = []
    for raw in reversed(raw_traces):
        if stage and raw.get("stage") != stage:
            continue
        if customer_id and (raw.get("customer_id") or "").lower() != customer_id.strip().lower():
            continue
        filtered.append(AITraceEntry(**raw))
        if len(filtered) >= limit:
            break
    return filtered
