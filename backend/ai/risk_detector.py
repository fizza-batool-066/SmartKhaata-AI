"""AI & message-level risk detection for SmartKhaata-AI (no price/stock/invoice math)."""

from __future__ import annotations

import os
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Sequence

from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from ai.extractor import DEFAULT_GEMINI_MODEL, ExtractedItem
from ai.product_matcher import load_catalog_products, match_product
from ai.trace_logger import extract_token_usage, get_traces, log_trace
from utils.env_loader import load_backend_env
from utils.json_store import read_json, write_json

HOUSEHOLD_QTY_THRESHOLD = 100.0
DUPLICATE_WINDOW_MINUTES = 2
DUPLICATE_SIMILARITY_THRESHOLD = 0.90
COMPLAINTS_FILE = "complaints.json"

UNIT_FAMILIES: Dict[str, str] = {
    "kg": "weight",
    "g": "weight",
    "gram": "weight",
    "grams": "weight",
    "grammes": "weight",
    "kilo": "weight",
    "liter": "volume",
    "litre": "volume",
    "liters": "volume",
    "l": "volume",
    "ml": "volume",
    "dozen": "count",
    "piece": "count",
    "pieces": "count",
    "pcs": "count",
    "pack": "package",
    "packs": "package",
    "packet": "package",
    "box": "package",
}

COMPLAINT_KEYWORDS = [
    "complaint",
    "shikayat",
    "kharab",
    "expired",
    "spoiled",
    "rotten",
    "stale",
    "bad quality",
    "wrong item",
    "galat",
    "damaged",
    "broken",
    "toota",
    "refund",
    "wapas",
    "missing",
    "kam tha",
    "kam bheja",
    "nakli",
    "smell",
    "badbu",
    "خراب",
    "شکایت",
    "غلط",
]

CREDIT_KEYWORDS = [
    "udhar",
    "udhaar",
    "khata",
    "khaata",
    "credit",
    "baad mein",
    "baad me",
    "next month",
    "next year",
    "aglay mahinay",
    "sal baad",
    "likh lo",
    "ادھار",
    "کھاتہ",
]

SUSPICIOUS_CREDIT_PHRASES = [
    "next year",
    "aglay saal",
    "sal baad",
    "without limit",
    "no limit",
    "don't check",
    "skip approval",
    "urgent udhar",
    "cash nahi",
    "never pay",
]


class RiskFlag(BaseModel):
    """Individual detected risk or anomaly."""

    type: str
    severity: str = Field(default="medium", description="low | medium | high")
    message: str


class AIRiskAssessment(BaseModel):
    """Structured risk assessment output."""

    risk: bool = False
    risk_level: str = "none"
    flags: List[RiskFlag] = Field(default_factory=list)
    requires_owner_review: bool = False
    recommended_action: str = "Proceed"
    trace_id: Optional[str] = None


class _GeminiRiskSchema(BaseModel):
    is_complaint: bool = False
    is_suspicious_credit: bool = False
    explanation: str = ""


def _parse_numeric_qty(qty: Any) -> Optional[float]:
    if isinstance(qty, (int, float)):
        return float(qty)
    if isinstance(qty, str) and qty.strip():
        try:
            return float(qty.strip())
        except ValueError:
            return None
    return None


def _check_unrealistic_quantities(
    text: str,
    items: Sequence[ExtractedItem | Dict[str, Any]],
) -> List[RiskFlag]:
    flags: List[RiskFlag] = []
    for raw_item in items:
        item = raw_item if isinstance(raw_item, ExtractedItem) else ExtractedItem(**raw_item)
        qty = _parse_numeric_qty(item.quantity)
        unit_lower = (item.unit or "").strip().lower()
        # Allow grams >= 100 (e.g. 250 grams = paao)
        if unit_lower in {"g", "gram", "grams", "ml"}:
            continue
        if qty is not None and qty >= HOUSEHOLD_QTY_THRESHOLD:
            unit_label = f" {item.unit}" if item.unit else ""
            suggested = max(1, round(qty / 100))
            flags.append(
                RiskFlag(
                    type="unrealistic_household_order",
                    severity="high",
                    message=(
                        f"{qty:g}{unit_label} detected for {item.name}. "
                        f"Did you mean {suggested}{unit_label}?"
                    ),
                )
            )

    if not items and text:
        for match in re.finditer(r"\b(\d+(?:\.\d+)?)\s*(kg|kilo|liter|litre|dozen|pack)\b", text, re.I):
            qty = float(match.group(1))
            unit = match.group(2)
            if qty >= HOUSEHOLD_QTY_THRESHOLD:
                suggested = max(1, round(qty / 100))
                flags.append(
                    RiskFlag(
                        type="unrealistic_household_order",
                        severity="high",
                        message=f"{qty:g} {unit} detected. Did you mean {suggested} {unit}?",
                    )
                )
    return flags


def _check_duplicate_messages(
    text: str,
    customer_id: Optional[str],
    recent_messages: Optional[Sequence[str]] = None,
    exclude_trace_id: Optional[str] = None,
) -> List[RiskFlag]:
    if not text or not text.strip():
        return []

    candidates: List[str] = list(recent_messages or [])
    if not candidates:
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=DUPLICATE_WINDOW_MINUTES)
        traces = get_traces(limit=30, stage="text_extraction", customer_id=customer_id)
        for trace in traces:
            if exclude_trace_id and trace.trace_id == exclude_trace_id:
                continue
            try:
                ts = datetime.fromisoformat(trace.timestamp)
            except ValueError:
                continue
            if ts >= cutoff and isinstance(trace.input, dict) and trace.input.get("text"):
                candidates.append(str(trace.input["text"]))

    norm_current = re.sub(r"\s+", " ", text.strip().lower())
    for prev in candidates:
        norm_prev = re.sub(r"\s+", " ", prev.strip().lower())
        if not norm_prev:
            continue
        if norm_current == norm_prev:
            return [
                RiskFlag(
                    type="duplicate_message",
                    severity="medium",
                    message="Duplicate customer message detected within recent window",
                )
            ]
        vec = TfidfVectorizer(ngram_range=(1, 2))
        mat = vec.fit_transform([norm_current, norm_prev])
        sim = float(cosine_similarity(mat[0:1], mat[1:2])[0][0])
        if sim >= DUPLICATE_SIMILARITY_THRESHOLD:
            return [
                RiskFlag(
                    type="duplicate_message",
                    severity="medium",
                    message=f"Near-duplicate message detected (similarity={sim:.2f})",
                )
            ]
    return []


def _check_unit_conflicts(
    items: Sequence[ExtractedItem | Dict[str, Any]],
    catalog: Optional[Sequence[Dict[str, Any]]] = None,
) -> List[RiskFlag]:
    flags: List[RiskFlag] = []
    catalog_data = list(catalog) if catalog is not None else load_catalog_products()
    if not catalog_data:
        return flags

    for raw_item in items:
        item = raw_item if isinstance(raw_item, ExtractedItem) else ExtractedItem(**raw_item)
        item_name = item.name or item.item
        matched = match_product(query=item_name, catalog=catalog_data, top_k=1, min_score=0.45)
        if not matched.matches or not matched.matches[0].unit:
            continue

        expected_unit = matched.matches[0].unit.strip().lower()
        expected_family = UNIT_FAMILIES.get(expected_unit, expected_unit)
        req_unit = (item.unit or "").strip().lower()

        # Specific Kiryana unit conflict: e.g., "2 eggs" vs "2 dozen eggs"
        if expected_unit == "dozen":
            if not req_unit or req_unit in {"piece", "pieces", "pcs", "egg", "eggs", "unit"}:
                qty = _parse_numeric_qty(item.quantity) or 2
                flags.append(
                    RiskFlag(
                        type="unit_conflict",
                        severity="medium",
                        message=(
                            f"Unit clarification needed for '{matched.matches[0].name}': "
                            f"Did you mean {qty:g} individual pieces or {qty:g} dozen?"
                        ),
                    )
                )
                continue

        if not req_unit:
            continue
        # Allow grams/g for kg products (e.g., paao = 250 grams)
        req_family = UNIT_FAMILIES.get(req_unit, req_unit)
        if req_family != expected_family:
            flags.append(
                RiskFlag(
                    type="unit_conflict",
                    severity="medium",
                    message=(
                        f"Unit conflict for '{matched.matches[0].name}': "
                        f"requested '{item.unit}' ({req_family}), expected '{expected_unit}' ({expected_family})"
                    ),
                )
            )
    return flags


def _check_suspicious_credit(
    text: str,
    items: Sequence[ExtractedItem | Dict[str, Any]],
    intent: Optional[str] = None,
) -> List[RiskFlag]:
    flags: List[RiskFlag] = []
    lower_text = text.lower()
    mentions_credit = intent == "credit_request" or any(kw in lower_text for kw in CREDIT_KEYWORDS)
    if not mentions_credit:
        return flags

    for phrase in SUSPICIOUS_CREDIT_PHRASES:
        if phrase in lower_text:
            flags.append(
                RiskFlag(
                    type="suspicious_credit_request",
                    severity="high",
                    message=f"Suspicious credit phrasing detected: '{phrase}'",
                )
            )
            return flags

    # Large monetary credit figure mentioned directly in text (e.g. "udhar 25000")
    for num_match in re.finditer(r"\b(\d{4,7})\b", lower_text):
        amount_val = int(num_match.group(1))
        if amount_val >= 10000:
            flags.append(
                RiskFlag(
                    type="suspicious_credit_request",
                    severity="high",
                    message=f"Large credit amount requested in message ({amount_val})",
                )
            )
            return flags

    # Credit request combined with high item quantity
    for raw_item in items:
        item = raw_item if isinstance(raw_item, ExtractedItem) else ExtractedItem(**raw_item)
        qty = _parse_numeric_qty(item.quantity)
        if qty is not None and qty >= 25:
            flags.append(
                RiskFlag(
                    type="suspicious_credit_request",
                    severity="medium",
                    message=f"Bulk quantity ({qty:g} {item.unit}) requested on credit",
                )
            )
            break

    return flags


def _record_complaint(customer_id: Optional[str], text: str, reason: str) -> None:
    complaints = read_json(COMPLAINTS_FILE, default=[])
    complaints.insert(
        0,
        {
            "complaint_id": f"CMP-{len(complaints) + 1:04d}",
            "customer_id": customer_id or "GUEST",
            "message": text,
            "reason": reason,
            "status": "Open - Routed to Owner",
            "created_at": datetime.now(timezone.utc).isoformat(),
        },
    )
    write_json(COMPLAINTS_FILE, complaints)


def _check_complaints(
    text: str,
    intent: Optional[str] = None,
    customer_id: Optional[str] = None,
) -> List[RiskFlag]:
    lower_text = text.lower()
    matched_kw = [kw for kw in COMPLAINT_KEYWORDS if kw in lower_text]
    if intent == "complaint" or matched_kw:
        detail = (
            f"Customer complaint routed to shop owner ({', '.join(matched_kw[:3])})"
            if matched_kw
            else "Customer complaint routed to shop owner"
        )
        _record_complaint(customer_id, text, detail)
        return [
            RiskFlag(
                type="customer_complaint",
                severity="high",
                message=detail,
            )
        ]
    return []


def assess_message_risk(
    text: str,
    items: Optional[Sequence[ExtractedItem | Dict[str, Any]]] = None,
    customer_id: Optional[str] = None,
    intent: Optional[str] = None,
    recent_messages: Optional[Sequence[str]] = None,
    exclude_trace_id: Optional[str] = None,
    catalog: Optional[Sequence[Dict[str, Any]]] = None,
    use_gemini: bool = False,
    gemini_client: Any = None,
) -> AIRiskAssessment:
    """Detect unrealistic orders, duplicates, unit conflicts, suspicious credit, and complaints."""
    item_list = list(items or [])
    flags: List[RiskFlag] = []
    flags.extend(_check_unrealistic_quantities(text, item_list))
    flags.extend(
        _check_duplicate_messages(
            text,
            customer_id,
            recent_messages=recent_messages,
            exclude_trace_id=exclude_trace_id,
        )
    )
    flags.extend(_check_unit_conflicts(item_list, catalog=catalog))
    flags.extend(_check_suspicious_credit(text, item_list, intent=intent))
    flags.extend(_check_complaints(text, intent=intent, customer_id=customer_id))

    model_name = "deterministic_ai_risk_rules"
    raw_model_response: Any = None
    token_usage = None

    load_backend_env()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if use_gemini and (api_key or gemini_client is not None):
        from google import genai
        from google.genai import types

        selected_model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
        client = gemini_client or genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=selected_model,
            contents=(
                f"Analyze this Kiryana customer message strictly for (1) customer complaint and "
                f"(2) suspicious credit request (no pricing/stock math):\n\"\"\"{text}\"\"\""
            ),
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=_GeminiRiskSchema,
                temperature=0.0,
            ),
        )
        raw_model_response = getattr(response, "text", "{}")
        token_usage = extract_token_usage(response)
        model_name = f"{selected_model}+risk_rules"
        parsed = _GeminiRiskSchema.model_validate_json(raw_model_response)
        existing_types = {f.type for f in flags}
        if parsed.is_complaint and "customer_complaint" not in existing_types:
            flags.append(
                RiskFlag(
                    type="customer_complaint",
                    severity="medium",
                    message=parsed.explanation or "Complaint detected by Gemini 2.5 Flash",
                )
            )
        if parsed.is_suspicious_credit and "suspicious_credit_request" not in existing_types:
            flags.append(
                RiskFlag(
                    type="suspicious_credit_request",
                    severity="high",
                    message=parsed.explanation or "Suspicious credit request detected by Gemini 2.5 Flash",
                )
            )

    has_risk = len(flags) > 0
    severities = {f.severity for f in flags}
    if "high" in severities:
        risk_level = "high"
    elif "medium" in severities:
        risk_level = "medium"
    elif has_risk:
        risk_level = "low"
    else:
        risk_level = "none"

    assessment = AIRiskAssessment(
        risk=has_risk,
        risk_level=risk_level,
        flags=flags,
        requires_owner_review=has_risk,
        recommended_action="Approval required" if has_risk else "Proceed",
    )

    trace = log_trace(
        stage="risk_detection",
        customer_id=customer_id,
        input_data={"text": text, "item_count": len(item_list)},
        extracted_output=assessment.model_dump(mode="json", exclude={"trace_id"}),
        confidence_score=0.95 if has_risk else 0.9,
        model_name=model_name,
        model_response=raw_model_response,
        token_usage=token_usage,
    )
    assessment.trace_id = trace.trace_id
    return assessment
