"""Handwritten shopping list OCR and structured order extraction via Gemini 2.5 Flash."""

from __future__ import annotations

import io
import mimetypes
import os
from pathlib import Path
from typing import Any, Dict, Optional, Union

from PIL import Image
from pydantic import BaseModel, Field

from ai.extractor import DEFAULT_GEMINI_MODEL, ExtractionOutput, extract_order_from_text
from ai.trace_logger import extract_token_usage, log_trace
from utils.env_loader import load_backend_env

OCR_SYSTEM_PROMPT = """You are an OCR specialist for a Pakistani Kiryana (grocery) store.
Read handwritten or printed shopping list images written in Urdu, English, Roman Urdu, or mixed scripts.
Transcribe every line faithfully as plain text, preserving quantities, units (kg, g, liter, dozen, pack), brands, and any reference notes (e.g. "wahi doodh").
Do NOT calculate prices, totals, or invent items not visible in the image."""


class OCRTextResult(BaseModel):
    """Intermediate OCR transcription extracted from an image."""

    raw_text: str
    confidence_score: float = Field(default=0.9, ge=0.0, le=1.0)
    trace_id: Optional[str] = None


class ImageOrderResult(BaseModel):
    """Complete Image -> OCR/Vision -> Text -> Structured JSON result."""

    ocr: OCRTextResult
    extraction: ExtractionOutput


def _get_genai_client(client: Any = None) -> Any:
    if client is not None:
        return client
    load_backend_env()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY environment variable is not set. "
            "Export GEMINI_API_KEY before calling image OCR."
        )
    from google import genai

    return genai.Client(api_key=api_key)


def _load_image_bytes(
    image_source: Union[str, Path, bytes],
    filename: str = "list.jpg",
) -> tuple[bytes, str, Dict[str, Any]]:
    if isinstance(image_source, (bytes, bytearray)):
        raw_bytes = bytes(image_source)
        mime_type = mimetypes.guess_type(filename)[0] or "image/jpeg"
        # Validate readable image via Pillow
        with Image.open(io.BytesIO(raw_bytes)) as img:
            width, height = img.size
            fmt = (img.format or "JPEG").lower()
            if mime_type == "application/octet-stream":
                mime_type = f"image/{fmt}"
        meta = {"filename": filename, "width": width, "height": height, "mime_type": mime_type}
        return raw_bytes, mime_type, meta

    path_obj = Path(image_source)
    if not path_obj.exists():
        raise FileNotFoundError(f"Image file not found: {path_obj}")
    raw_bytes = path_obj.read_bytes()
    mime_type = mimetypes.guess_type(path_obj.name)[0] or "image/jpeg"
    with Image.open(io.BytesIO(raw_bytes)) as img:
        width, height = img.size
    meta = {"filename": path_obj.name, "path": str(path_obj), "width": width, "height": height}
    return raw_bytes, mime_type, meta


def extract_text_from_image(
    image_source: Union[str, Path, bytes],
    filename: str = "list.jpg",
    customer_id: Optional[str] = None,
    client: Any = None,
    model: Optional[str] = None,
) -> OCRTextResult:
    """Step 1: Image -> OCR/Vision -> raw text using Gemini Vision."""
    genai_client = _get_genai_client(client)
    selected_model = model or os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
    image_bytes, mime_type, input_meta = _load_image_bytes(image_source, filename=filename)

    try:
        from google.genai import types

        image_part = types.Part.from_bytes(data=image_bytes, mime_type=mime_type)
        gen_config = types.GenerateContentConfig(
            system_instruction=OCR_SYSTEM_PROMPT,
            temperature=0.0,
        )
    except ImportError:
        if client is None:
            raise RuntimeError("google-genai is not installed. Run: pip install google-genai")
        image_part = {"data": image_bytes, "mime_type": mime_type}
        gen_config = {
            "system_instruction": OCR_SYSTEM_PROMPT,
            "temperature": 0.0,
        }

    response = genai_client.models.generate_content(
        model=selected_model,
        contents=[
            image_part,
            "Transcribe all grocery items and notes from this handwritten list accurately.",
        ],
        config=gen_config,
    )

    raw_text = (getattr(response, "text", "") or "").strip()
    confidence = 0.9 if raw_text else 0.0

    trace = log_trace(
        stage="image_ocr",
        customer_id=customer_id,
        input_data=input_meta,
        extracted_output={"raw_text": raw_text},
        confidence_score=confidence,
        model_name=selected_model,
        model_response=raw_text,
        token_usage=extract_token_usage(response),
    )

    return OCRTextResult(
        raw_text=raw_text,
        confidence_score=confidence,
        trace_id=trace.trace_id,
    )


def process_handwritten_list(
    image_source: Union[str, Path, bytes],
    filename: str = "list.jpg",
    customer_id: Optional[str] = None,
    client: Any = None,
    model: Optional[str] = None,
) -> ImageOrderResult:
    """Run Image -> OCR/Vision -> Text -> Structured JSON order extraction."""
    ocr_result = extract_text_from_image(
        image_source=image_source,
        filename=filename,
        customer_id=customer_id,
        client=client,
        model=model,
    )
    if not ocr_result.raw_text:
        raise ValueError("No readable text detected in the uploaded image")

    extraction = extract_order_from_text(
        text=ocr_result.raw_text,
        customer_id=customer_id,
        client=client,
        model=model,
    )
    return ImageOrderResult(ocr=ocr_result, extraction=extraction)
