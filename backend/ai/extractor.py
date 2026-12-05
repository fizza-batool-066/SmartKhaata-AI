"""Gemini text understanding, local unit normalization, and order extraction for SmartKhaata-AI."""

from __future__ import annotations

import json
import os
import re
from typing import Any, Dict, List, Optional, Union

from pydantic import BaseModel, Field, model_validator

from ai.product_matcher import ProductMatch, match_product
from ai.trace_logger import extract_token_usage, log_trace
from utils.env_loader import load_backend_env
from utils.json_store import read_json

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
GEMINI_MODEL = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)

MEMORY_PATTERNS = [
    r"\bsame as last time\b",
    r"\bsame order\b",
    r"\busual item\b",
    r"\busual rice\b",
    r"\busual\b",
    r"\bpichli baar\b",
    r"\bw[ao]hi\b",
    r"\bwoh[iy]\b",
    r"\bpehle wala\b",
    r"\bpehle jaisa\b",
    r"\broz wala\b",
    r"\bhamesha wala\b",
    r"\bپچھلی بار\b",
    r"\bوہی\b",
]


class ExtractedItem(BaseModel):
    """Single item extracted from customer text, audio transcript, or OCR."""

    item: str = Field(default="", description="Extracted item name")
    name: str = Field(default="", description="Normalized item name")
    quantity: Union[float, str] = Field(
        default="",
        description="Numeric quantity (e.g., 2, 1.5, 250) or empty string if unspecified",
    )
    unit: str = Field(default="", description="Unit such as kg, grams, liter, dozen, pack, or empty string")
    brand: str = Field(default="", description="Brand name if mentioned (e.g., Olpers, Tapal)")
    reference: str = Field(
        default="",
        description="Customer memory phrase if item refers to past history",
    )
    confidence: float = Field(default=0.0, ge=0.0, le=1.0, description="Extraction confidence between 0 and 1")

    @model_validator(mode="after")
    def _sync_item_and_name(self) -> "ExtractedItem":
        if not self.name and self.item:
            self.name = self.item
        if not self.item and self.name:
            self.item = self.name
        return self


class MemoryReference(BaseModel):
    """Detected customer memory reference and historical product candidates."""

    phrase: str
    item_hint: str = ""
    candidate_products: List[str] = Field(default_factory=list)
    last_order_items: List[Dict[str, Any]] = Field(default_factory=list)


class GeminiExtractionSchema(BaseModel):
    """Structured JSON schema requested from Gemini."""

    language_detected: str = Field(default="mixed")
    intent: str = Field(default="order")
    items: List[ExtractedItem] = Field(default_factory=list)
    memory_references: List[str] = Field(default_factory=list)


class ExtractionOutput(BaseModel):
    """Complete AI extraction output compatible with SmartKhaata-AI backend APIs."""

    items: List[ExtractedItem]
    language_detected: str = "mixed"
    intent: str = "order"
    memory_references: List[MemoryReference] = Field(default_factory=list)
    matched_products: Dict[str, List[ProductMatch]] = Field(default_factory=dict)
    clarification_prompts: List[str] = Field(default_factory=list)
    confirmation_prompt: Optional[str] = None
    backend_order_draft: Optional[Dict[str, Any]] = None
    confidence_score: float = 0.0
    trace_id: Optional[str] = None


EXTRACTION_SYSTEM_PROMPT = """You are the AI understanding engine for SmartKhaata-AI, a Pakistani Kiryana (grocery) & wholesale store assistant.

Your ONLY job is to understand and extract structured order intent from customer messages in:
- English
- Urdu (Arabic/Nastaliq script)
- Roman Urdu (e.g. chawal, anday, doodh, cheeni, atta, tel, patti)
- Mixed language

STRICT RULES:
1. Do NOT calculate prices, totals, discounts, stock availability, credit balances, or invoices.
2. Convert local Urdu/Roman-Urdu units accurately:
   - "dedh" -> 1.5 (e.g., "dedh dozen" -> quantity 1.5, unit "dozen"; "dedh kg" -> quantity 1.5, unit "kg")
   - "paao" / "pao" -> quantity 250, unit "grams" (250 grams)
   - "darjan" -> unit "dozen" (or 12 pieces; "1 darjan" -> quantity 1, unit "dozen"; "dedh darjan" -> quantity 1.5, unit "dozen")
   - "aadha" / "half" -> 0.5
   - "sawa" -> 1.25
   - "dhai" -> 2.5
   - "do" -> 2, "teen" -> 3, "chaar" -> 4, "paanch" -> 5
3. Keep item names clean (e.g., "chawal" -> "chawal", "anday" -> "Eggs", "doodh" -> "Milk", "cheeni" -> "Sugar", "atta" -> "Wheat Flour"), while preserving any specific brand in `brand` (e.g., "Olpers", "Tarang", "Tapal"). Populate both `item` and `name`.
4. If the customer refers to past purchases ("same as last time", "wahi doodh", "wohi doodh jo pichli baar liya tha", "usual rice", "usual item", "pehle wala"), put the exact reference phrase in `reference` on that item and also include it in `memory_references`.
5. If quantity is not mentioned (e.g., "wohi doodh jo pichli baar liya tha"), set `quantity` to "" (empty string).
6. Set `intent` to one of: "order", "complaint", "credit_request", "order_edit", "repeat_order", "inquiry".
7. Set `confidence` per item as a float from 0.0 to 1.0.
Return valid JSON matching the schema."""


def _get_genai_client(client: Any = None) -> Any:
    if client is not None:
        return client
    load_backend_env()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY environment variable is not set. "
            "Export GEMINI_API_KEY before calling Gemini extraction."
        )
    from google import genai

    return genai.Client(api_key=api_key)


def _load_customer_memory_context(customer_id: Optional[str]) -> Dict[str, Any]:
    """Fetch non-financial customer product history for memory resolution."""
    if not customer_id:
        return {"favourite_products": [], "recent_items": [], "last_order_items": []}

    customers = read_json("customers.json", default=[])
    customer = next(
        (c for c in customers if c["customer_id"].strip().lower() == customer_id.strip().lower()),
        None,
    )
    if customer is None:
        return {"favourite_products": [], "recent_items": [], "last_order_items": []}

    orders = read_json("orders.json", default=[])
    recent_items: List[str] = []
    last_order_items: List[Dict[str, Any]] = []
    for order in reversed(orders):
        if order["customer_id"].strip().lower() == customer_id.strip().lower():
            if order.get("status") == "cancelled":
                continue
            if not last_order_items:
                last_order_items = [
                    {"name": it["name"], "quantity": it["quantity"], "unit": it["unit"]}
                    for it in order.get("items", [])
                ]
            for it in order.get("items", []):
                if it["name"] not in recent_items:
                    recent_items.append(it["name"])

    return {
        "favourite_products": customer.get("favourite_products", []),
        "recent_items": recent_items,
        "last_order_items": last_order_items,
    }


def _detect_memory_phrases(text: str) -> List[str]:
    found: List[str] = []
    for pattern in MEMORY_PATTERNS:
        for match in re.finditer(pattern, text, flags=re.IGNORECASE):
            phrase = match.group(0).strip()
            if phrase and phrase.lower() not in [f.lower() for f in found]:
                found.append(phrase)
    return found


def _apply_local_unit_rules(text: str, items: List[ExtractedItem]) -> List[ExtractedItem]:
    """Ensure local unit conversions (dedh=1.5, paao=250 grams, darjan=dozen) are exact."""
    lower_text = text.lower()
    updated: List[ExtractedItem] = []
    for it in items:
        unit_lower = it.unit.strip().lower()
        if unit_lower in {"darjan", "darzan"}:
            it.unit = "dozen"
        elif unit_lower in {"pao", "paao"}:
            qty_num = 1.0
            try:
                if it.quantity != "":
                    qty_num = float(it.quantity)
            except (TypeError, ValueError):
                qty_num = 1.0
            it.quantity = round(qty_num * 250.0, 2)
            it.unit = "grams"

        if "paao" in lower_text or "pao" in lower_text:
            if unit_lower in {"gram", "grams", "g"} and it.quantity in {0.25, 1, "1", "0.25"}:
                it.quantity = 250.0
                it.unit = "grams"
        updated.append(it)
    return updated


def _resolve_memory_candidates(
    phrase: str,
    item_hint: str,
    customer_context: Dict[str, Any],
    customer_id: Optional[str],
) -> tuple[List[str], List[Dict[str, Any]]]:
    """Resolve memory hints against customer favourites and past ordered items."""
    last_order_items = customer_context.get("last_order_items", [])
    history_pool = list(
        dict.fromkeys(
            customer_context.get("recent_items", []) + customer_context.get("favourite_products", [])
        )
    )
    if not history_pool:
        return [], last_order_items
    if item_hint:
        matched = match_product(
            query=item_hint,
            catalog=history_pool,
            customer_id=customer_id,
            top_k=3,
            min_score=0.2,
        )
        if matched.matches:
            return [m.name for m in matched.matches], last_order_items
    return history_pool[:3], last_order_items


def _build_backend_order_draft(
    customer_id: Optional[str],
    items: List[ExtractedItem],
    matched_products: Dict[str, List[ProductMatch]],
    memory_refs: List[MemoryReference],
    last_order_items: List[Dict[str, Any]],
) -> Optional[Dict[str, Any]]:
    """Build a clean draft payload compatible with backend POST /orders."""
    draft_items: List[Dict[str, Any]] = []

    for item in items:
        key = item.name or item.item
        candidates = matched_products.get(key, [])
        resolved_name = candidates[0].name if candidates else key

        if item.reference and mem_match(item.reference, memory_refs):
            mem_cands = mem_match(item.reference, memory_refs)
            if mem_cands:
                resolved_name = mem_cands[0]

        qty: Optional[float] = None
        if isinstance(item.quantity, (int, float)) and float(item.quantity) > 0:
            qty = float(item.quantity)
        elif isinstance(item.quantity, str) and item.quantity.strip():
            try:
                parsed_qty = float(item.quantity.strip())
                if parsed_qty > 0:
                    qty = parsed_qty
            except ValueError:
                qty = None

        # If quantity omitted for a memory reference item, look up quantity from last order
        unit = item.unit
        if qty is None and item.reference:
            prev = next(
                (lo for lo in last_order_items if lo["name"].lower() == resolved_name.lower()),
                None,
            )
            if prev:
                qty = float(prev["quantity"])
                unit = unit or str(prev["unit"])

        if qty is None:
            continue

        resolved_unit = unit or (candidates[0].unit if candidates and candidates[0].unit else "")
        entry: Dict[str, Any] = {"name": resolved_name, "quantity": qty}
        if resolved_unit:
            entry["unit"] = resolved_unit
        draft_items.append(entry)

    if not draft_items:
        return None

    return {
        "customer_id": customer_id or "",
        "items": draft_items,
    }


def mem_match(reference: str, memory_refs: List[MemoryReference]) -> List[str]:
    for m in memory_refs:
        if m.phrase.lower() in reference.lower() or reference.lower() in m.phrase.lower():
            if m.candidate_products:
                return m.candidate_products
    return []


def extract_order_from_text(
    text: str,
    customer_id: Optional[str] = None,
    client: Any = None,
    model: Optional[str] = None,
) -> ExtractionOutput:
    """Extract structured order items, local units, and memory references using Gemini."""
    if not text or not text.strip():
        raise ValueError("Input text must not be empty")

    genai_client = _get_genai_client(client)
    selected_model = model or os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
    customer_context = _load_customer_memory_context(customer_id)

    user_prompt = (
        f"Customer message:\n\"\"\"{text.strip()}\"\"\"\n\n"
        f"Known customer product history (for memory reference hints only, do not invent unmentioned items): "
        f"{json.dumps(customer_context, ensure_ascii=False)}"
    )

    try:
        from google.genai import types

        gen_config = types.GenerateContentConfig(
            system_instruction=EXTRACTION_SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=GeminiExtractionSchema,
            temperature=0.1,
        )
    except ImportError:
        if client is None:
            raise RuntimeError("google-genai is not installed. Run: pip install google-genai")
        gen_config = {
            "system_instruction": EXTRACTION_SYSTEM_PROMPT,
            "response_mime_type": "application/json",
            "response_schema": GeminiExtractionSchema,
            "temperature": 0.1,
        }

    response = genai_client.models.generate_content(
        model=selected_model,
        contents=user_prompt,
        config=gen_config,
    )

    raw_text = getattr(response, "text", "") or "{}"
    parsed = GeminiExtractionSchema.model_validate_json(raw_text)
    parsed.items = _apply_local_unit_rules(text, parsed.items)

    memory_phrases = list(parsed.memory_references)
    for item in parsed.items:
        if item.reference and item.reference not in memory_phrases:
            memory_phrases.append(item.reference)
    for regex_phrase in _detect_memory_phrases(text):
        if not any(regex_phrase.lower() in p.lower() for p in memory_phrases):
            memory_phrases.append(regex_phrase)

    memory_refs: List[MemoryReference] = []
    for phrase in memory_phrases:
        hint_item = next(
            (it.name for it in parsed.items if it.reference and phrase.lower() in it.reference.lower()),
            "",
        )
        if not hint_item:
            hint_item = next((it.name for it in parsed.items if it.reference), "")
        candidates, last_items = _resolve_memory_candidates(
            phrase, hint_item, customer_context, customer_id
        )
        memory_refs.append(
            MemoryReference(
                phrase=phrase,
                item_hint=hint_item,
                candidate_products=candidates,
                last_order_items=last_items,
            )
        )

    matched_products: Dict[str, List[ProductMatch]] = {}
    clarification_prompts: List[str] = []
    for item in parsed.items:
        key = item.name or item.item
        query_term = f"{item.brand} {key}".strip() if item.brand else key
        match_res = match_product(
            query=query_term,
            customer_id=customer_id,
            top_k=4,
            min_score=0.2,
        )
        matched_products[key] = match_res.matches
        if match_res.needs_clarification and match_res.clarification_prompt:
            clarification_prompts.append(match_res.clarification_prompt)

    confirmation_prompt: Optional[str] = None
    lower_msg = text.lower()
    if any(
        p in lower_msg
        for p in ("same as last time", "same order", "pehle wala order", "pichli baar wala order")
    ) and customer_context.get("last_order_items"):
        summary = ", ".join(
            f"{lo['quantity']:g} {lo['unit']} {lo['name']}"
            for lo in customer_context["last_order_items"]
        )
        confirmation_prompt = f"Last order: {summary}. Same order confirm kar dein?"

    confidences = [float(item.confidence) for item in parsed.items if item.confidence is not None]
    avg_confidence = round(sum(confidences) / len(confidences), 4) if confidences else 0.0

    backend_draft = _build_backend_order_draft(
        customer_id=customer_id,
        items=parsed.items,
        matched_products=matched_products,
        memory_refs=memory_refs,
        last_order_items=customer_context.get("last_order_items", []),
    )

    output = ExtractionOutput(
        items=parsed.items,
        language_detected=parsed.language_detected,
        intent=parsed.intent,
        memory_references=memory_refs,
        matched_products=matched_products,
        clarification_prompts=clarification_prompts,
        confirmation_prompt=confirmation_prompt,
        backend_order_draft=backend_draft,
        confidence_score=avg_confidence,
    )

    trace = log_trace(
        stage="text_extraction",
        customer_id=customer_id,
        input_data={"text": text},
        extracted_output=output.model_dump(mode="json", exclude={"trace_id"}),
        confidence_score=avg_confidence,
        model_name=selected_model,
        model_response=raw_text,
        token_usage=extract_token_usage(response),
    )
    output.trace_id = trace.trace_id
    return output
