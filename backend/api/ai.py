"""AI understanding API endpoints (chat, extraction, voice, OCR, matching, risk, traces)."""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field

from ai import (
    AIRiskAssessment,
    AITraceEntry,
    ExtractionOutput,
    ImageOrderResult,
    ProductMatchResult,
    VoiceOrderResult,
    assess_message_risk,
    extract_order_from_text,
    get_traces,
    match_product,
    process_handwritten_list,
    process_voice_order,
)
from models.order import OrderItemEdit, OrderItemInput, OrderUpdateRequest
from services import inventory_service, order_service
from services.order_service import OrderEditBlockedError, OrderUnavailableError

router = APIRouter(prefix="/ai", tags=["AI Engine"])


class TextExtractRequest(BaseModel):
    """Customer message payload for AI text understanding."""

    text: str = Field(..., min_length=1, description="Customer text in English, Urdu, Roman Urdu, or mixed")
    customer_id: Optional[str] = Field(default=None, description="Optional customer ID for memory hints")


class TextUnderstandingResponse(BaseModel):
    """Combined structured extraction + message risk assessment."""

    extraction: ExtractionOutput
    risk_assessment: AIRiskAssessment


class RiskCheckRequest(BaseModel):
    """Payload to run AI message risk checks."""

    text: str = Field(..., min_length=1)
    customer_id: Optional[str] = None
    items: List[Dict[str, Any]] = Field(default_factory=list)
    intent: Optional[str] = None
    recent_messages: Optional[List[str]] = None
    use_gemini: bool = False


class AIChatRequest(BaseModel):
    """Conversational customer message request."""

    text: str = Field(..., min_length=1)
    customer_id: Optional[str] = None
    order_id: Optional[str] = None


class NLEditRequest(BaseModel):
    """Natural-language order edit request (e.g., 'Make rice 5 kg and remove eggs')."""

    text: str = Field(..., min_length=1)
    order_id: str = Field(..., min_length=1)


def _parse_nl_order_edits(text: str, existing_order: Dict[str, Any]) -> OrderUpdateRequest:
    """Parse natural-language edit commands clause-by-clause against an order's existing items."""
    lower = text.lower()
    clauses = re.split(r"\s*(?:,|\band\b|\baur\b)\s*", lower)
    edits_by_name: Dict[str, OrderItemEdit] = {}
    delivery_date: Optional[str] = None

    if "tomorrow" in lower or "kal" in lower:
        delivery_date = (datetime.now(timezone.utc) + timedelta(days=1)).strftime("%Y-%m-%d")

    for clause in clauses:
        if not clause.strip():
            continue
        for item in existing_order.get("items", []):
            item_name = item["name"]
            tokens = [t for t in item_name.lower().split() if len(t) >= 3]
            mentioned = item_name.lower() in clause or any(
                re.search(rf"\b{re.escape(t)}\b", clause) for t in tokens
            )
            if not mentioned:
                continue

            if re.search(r"\b(remove|delete|cancel|hata|hatao|nikal|nikalo)\b", clause):
                edits_by_name[item_name] = OrderItemEdit(name=item_name, remove=True)
                continue

            qty_match = re.search(
                rf"(?:{'|'.join(tokens)})\s*(?:to|ko)?\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:kg|kilo|liter|litre|dozen|pack)?\s*(?:of\s*)?(?:{'|'.join(tokens)})",
                clause,
            )
            if qty_match:
                val_str = qty_match.group(1) or qty_match.group(2)
                if val_str:
                    edits_by_name[item_name] = OrderItemEdit(name=item_name, quantity=float(val_str))

    return OrderUpdateRequest(items=list(edits_by_name.values()), delivery_date=delivery_date)


def _looks_like_edit_command(text: str, order_id: Optional[str]) -> bool:
    if not order_id:
        return False
    lower = text.lower()
    return any(
        kw in lower
        for kw in ("remove", "delete", "make ", "change ", "deliver tomorrow", "update ", "hata", "nikal")
    )


@router.post("/nl-edit", summary="Apply natural-language edit to an order")
def apply_nl_edit(payload: NLEditRequest) -> Dict[str, Any]:
    """Parse and apply a natural-language edit command on an order."""
    raw_order = order_service.get_order_raw(payload.order_id)
    if raw_order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Order '{payload.order_id}' not found")

    update_req = _parse_nl_order_edits(payload.text, raw_order)
    if not update_req.items and not update_req.delivery_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not identify item or delivery changes in your message.",
        )
    try:
        updated = order_service.edit_order(payload.order_id, update_req)
        return {
            "updated": True,
            "order": updated.model_dump(mode="json"),
            "invoice_version": updated.invoice_version,
            "change_log": updated.change_log,
            "message": f"Order {updated.order_id} updated (Invoice v{updated.invoice_version}).",
        }
    except OrderEditBlockedError as exc:
        return {
            "updated": False,
            "owner_approval_required": True,
            "order_id": exc.order_id,
            "order_status": exc.status,
            "message": f"Owner approval required — order {exc.order_id} is already {exc.status}.",
        }
    except (ValueError, KeyError, OrderUnavailableError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/chat", summary="Conversational AI assistant orchestration")
def ai_chat(payload: AIChatRequest) -> Dict[str, Any]:
    """Full customer chat pipeline: extraction, memory, matching, stock check, risk, or order edit."""
    # 1. Natural-language edit on an active order
    if _looks_like_edit_command(payload.text, payload.order_id):
        assert payload.order_id is not None
        edit_res = apply_nl_edit(NLEditRequest(text=payload.text, order_id=payload.order_id))
        return {
            "action": "order_edited" if edit_res.get("updated") else "owner_approval_required",
            "reply": edit_res["message"],
            "edit_result": edit_res,
        }

    # 2. Extract + risk assess
    try:
        extraction = extract_order_from_text(text=payload.text, customer_id=payload.customer_id)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    risk = assess_message_risk(
        text=payload.text,
        items=extraction.items,
        customer_id=payload.customer_id,
        intent=extraction.intent,
        exclude_trace_id=extraction.trace_id,
    )

    # 3. Complaint routing
    if any(f.type == "customer_complaint" for f in risk.flags):
        return {
            "action": "complaint_routed",
            "reply": "Maazrat! Aapki shikayat shop owner ko bhej di gayi hai. Wo jald aapse rabta karein ge.",
            "extraction": extraction.model_dump(mode="json"),
            "risk_assessment": risk.model_dump(mode="json"),
        }

    # 4. Quantity sanity / unit conflict / duplicate warning
    if risk.risk:
        warnings = "; ".join(f.message for f in risk.flags)
        return {
            "action": "needs_clarification",
            "reply": warnings,
            "extraction": extraction.model_dump(mode="json"),
            "risk_assessment": risk.model_dump(mode="json"),
        }

    # 5. "Same as last time" memory confirmation
    if extraction.confirmation_prompt:
        return {
            "action": "confirm_repeat_order",
            "reply": extraction.confirmation_prompt,
            "extraction": extraction.model_dump(mode="json"),
            "risk_assessment": risk.model_dump(mode="json"),
        }

    # 6. Price-affecting product ambiguity
    if extraction.clarification_prompts:
        return {
            "action": "needs_clarification",
            "reply": " ".join(extraction.clarification_prompts),
            "extraction": extraction.model_dump(mode="json"),
            "risk_assessment": risk.model_dump(mode="json"),
        }

    # 7. Live stock + alternative price comparison check
    draft_items = (extraction.backend_order_draft or {}).get("items", [])
    availability: Dict[str, Any] = {"available": True, "unavailable_items": []}
    if draft_items:
        order_inputs = [
            OrderItemInput(name=it["name"], quantity=float(it["quantity"]), unit=it.get("unit"))
            for it in draft_items
        ]
        availability = inventory_service.check_availability(order_inputs)

    if not availability["available"]:
        reasons = [u["reason"] for u in availability["unavailable_items"]]
        return {
            "action": "needs_replacement",
            "reply": " ".join(reasons),
            "extraction": extraction.model_dump(mode="json"),
            "risk_assessment": risk.model_dump(mode="json"),
            "availability": availability,
        }

    return {
        "action": "ready_to_confirm",
        "reply": f"Aapke {len(draft_items)} item(s) stock mein available hain. Order confirm kar dein?",
        "extraction": extraction.model_dump(mode="json"),
        "risk_assessment": risk.model_dump(mode="json"),
        "availability": availability,
    }


@router.post("/extract-text", response_model=TextUnderstandingResponse, summary="Extract order from text")
def extract_text(payload: TextExtractRequest) -> TextUnderstandingResponse:
    """Understand Urdu/English/Roman-Urdu text using Gemini and assess message risks."""
    try:
        extraction = extract_order_from_text(text=payload.text, customer_id=payload.customer_id)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    risk = assess_message_risk(
        text=payload.text,
        items=extraction.items,
        customer_id=payload.customer_id,
        intent=extraction.intent,
        exclude_trace_id=extraction.trace_id,
    )
    return TextUnderstandingResponse(extraction=extraction, risk_assessment=risk)


@router.post("/extract-voice", response_model=VoiceOrderResult, summary="Extract order from voice note")
async def extract_voice(
    audio: UploadFile = File(..., description="Audio file (wav, mp3, m4a, ogg, webm)"),
    customer_id: Optional[str] = Form(default=None),
    language: Optional[str] = Form(default=None, description="Optional Whisper language hint (e.g., ur, en)"),
) -> VoiceOrderResult:
    """Transcribe audio with Whisper (or Gemini audio fallback) and extract structured items."""
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded audio file is empty")
    try:
        return process_voice_order(
            audio_source=audio_bytes,
            filename=audio.filename or "audio.wav",
            customer_id=customer_id,
            language=language,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/extract-image", response_model=ImageOrderResult, summary="Extract order from handwritten list")
async def extract_image(
    image: UploadFile = File(..., description="Handwritten list image (jpg, png, webp)"),
    customer_id: Optional[str] = Form(default=None),
) -> ImageOrderResult:
    """Run Image -> OCR/Vision -> Text -> Structured JSON using Gemini."""
    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded image file is empty")
    try:
        return process_handwritten_list(
            image_source=image_bytes,
            filename=image.filename or "list.jpg",
            customer_id=customer_id,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/match-product", response_model=ProductMatchResult, summary="Semantic product matching")
def semantic_match_product(
    query: str = Query(..., min_length=1, description="Product phrase (e.g., chawal)"),
    customer_id: Optional[str] = Query(default=None),
    top_k: int = Query(default=5, ge=1, le=20),
    use_gemini_embeddings: bool = Query(default=False),
) -> ProductMatchResult:
    """Match colloquial/Urdu/Roman-Urdu terms to catalog products semantically and by history."""
    return match_product(
        query=query,
        customer_id=customer_id,
        top_k=top_k,
        use_gemini_embeddings=use_gemini_embeddings,
        log_result=True,
    )


@router.post("/risk-check", response_model=AIRiskAssessment, summary="Detect message-level risks")
def risk_check(payload: RiskCheckRequest) -> AIRiskAssessment:
    """Detect unrealistic quantities, duplicates, unit conflicts, suspicious credit, and complaints."""
    return assess_message_risk(
        text=payload.text,
        items=payload.items,
        customer_id=payload.customer_id,
        intent=payload.intent,
        recent_messages=payload.recent_messages,
        use_gemini=payload.use_gemini,
    )


@router.get("/traces", response_model=List[AITraceEntry], summary="List AI trace logs")
def list_ai_traces(
    limit: int = Query(default=50, ge=1, le=200),
    stage: Optional[str] = Query(default=None),
    customer_id: Optional[str] = Query(default=None),
) -> List[AITraceEntry]:
    """Return recent AI extraction, OCR, voice, matching, and risk trace logs."""
    return get_traces(limit=limit, stage=stage, customer_id=customer_id)
