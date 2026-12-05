"""Whisper voice transcription (OpenAI Whisper API + local fallback) and order extraction."""

from __future__ import annotations

import math
import mimetypes
import os
import tempfile
from pathlib import Path
from typing import Any, Dict, Optional, Union

import httpx
from pydantic import BaseModel, Field

from ai.extractor import DEFAULT_GEMINI_MODEL, ExtractionOutput, extract_order_from_text
from ai.trace_logger import log_trace
from utils.env_loader import load_backend_env

DEFAULT_WHISPER_MODEL = os.getenv("WHISPER_MODEL_SIZE", "base")
DEFAULT_WHISPER_API_MODEL = os.getenv("WHISPER_API_MODEL", "whisper-1")
OPENAI_TRANSCRIPTIONS_URL = "https://api.openai.com/v1/audio/transcriptions"
_LOADED_MODELS: Dict[str, Any] = {}


class TranscriptionResult(BaseModel):
    """Speech-to-text transcription payload from Whisper."""

    transcript: str
    language: str = "unknown"
    confidence_score: float = Field(default=0.0, ge=0.0, le=1.0)
    trace_id: Optional[str] = None


class VoiceOrderResult(BaseModel):
    """Combined Voice -> Transcript -> Order Extraction result."""

    transcription: TranscriptionResult
    extraction: ExtractionOutput


def _get_whisper_model(model_size: str = DEFAULT_WHISPER_MODEL, whisper_model: Any = None) -> Any:
    if whisper_model is not None:
        return whisper_model
    if model_size in _LOADED_MODELS:
        return _LOADED_MODELS[model_size]
    try:
        import whisper
    except ImportError as exc:
        raise RuntimeError(
            "openai-whisper is not installed for local mode. "
            "Configure OPENAI_API_KEY or run: pip install openai-whisper"
        ) from exc

    loaded = whisper.load_model(model_size)
    _LOADED_MODELS[model_size] = loaded
    return loaded


def _compute_whisper_confidence(result: Dict[str, Any]) -> float:
    """Estimate transcription confidence from Whisper segment avg_logprob."""
    segments = result.get("segments") or []
    if not segments:
        return 0.9 if (result.get("text") or "").strip() else 0.0

    probs = []
    for seg in segments:
        avg_logprob = seg.get("avg_logprob") if isinstance(seg, dict) else getattr(seg, "avg_logprob", None)
        no_speech_raw = (
            seg.get("no_speech_prob", 0.0) if isinstance(seg, dict) else getattr(seg, "no_speech_prob", 0.0)
        )
        no_speech_prob = float(no_speech_raw or 0.0)
        if avg_logprob is not None:
            prob = math.exp(float(avg_logprob)) * (1.0 - min(1.0, no_speech_prob))
            probs.append(max(0.0, min(1.0, prob)))
    if not probs:
        return 0.9
    return round(sum(probs) / len(probs), 4)


def _transcribe_via_openai_api(
    audio_bytes: bytes,
    filename: str,
    api_key: str,
    language: Optional[str] = None,
    api_model: str = DEFAULT_WHISPER_API_MODEL,
) -> Dict[str, Any]:
    """Call OpenAI Whisper API (/v1/audio/transcriptions) using openai SDK or httpx."""
    try:
        from openai import OpenAI

        client = OpenAI(api_key=api_key)
        kwargs: Dict[str, Any] = {
            "model": api_model,
            "file": (filename, audio_bytes),
            "response_format": "verbose_json",
        }
        if language:
            kwargs["language"] = language
        resp = client.audio.transcriptions.create(**kwargs)
        if hasattr(resp, "model_dump"):
            return resp.model_dump()
        return {
            "text": getattr(resp, "text", ""),
            "language": getattr(resp, "language", language or "unknown"),
            "segments": getattr(resp, "segments", []) or [],
        }
    except ImportError:
        data: Dict[str, str] = {
            "model": api_model,
            "response_format": "verbose_json",
        }
        if language:
            data["language"] = language
        response = httpx.post(
            OPENAI_TRANSCRIPTIONS_URL,
            headers={"Authorization": f"Bearer {api_key}"},
            data=data,
            files={"file": (filename, audio_bytes)},
            timeout=60.0,
        )
        if response.status_code >= 400:
            raise RuntimeError(f"OpenAI Whisper API error ({response.status_code}): {response.text}")
        return response.json()


def _transcribe_via_gemini_audio(
    audio_bytes: bytes,
    filename: str,
    api_key: str,
    language: Optional[str] = None,
) -> tuple[Dict[str, Any], str]:
    """Fallback speech-to-text using Gemini multimodal audio understanding."""
    from google import genai
    from google.genai import types

    mime_type = mimetypes.guess_type(filename)[0] or "audio/wav"
    if mime_type == "application/octet-stream":
        mime_type = "audio/wav"
    selected_model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
    client = genai.Client(api_key=api_key)
    lang_hint = f" Language hint: {language}." if language else ""
    response = client.models.generate_content(
        model=selected_model,
        contents=[
            types.Part.from_bytes(data=audio_bytes, mime_type=mime_type),
            (
                "Transcribe this Kiryana store customer voice note verbatim in its spoken language "
                "(Urdu, Roman Urdu, or English). Return only the spoken transcript text."
                f"{lang_hint}"
            ),
        ],
    )
    transcript = (getattr(response, "text", "") or "").strip()
    return (
        {
            "text": transcript,
            "language": language or "ur/en",
            "segments": [],
        },
        f"{selected_model}-audio-fallback",
    )


def transcribe_audio(
    audio_source: Union[str, Path, bytes],
    filename: str = "audio.wav",
    language: Optional[str] = None,
    model_size: str = DEFAULT_WHISPER_MODEL,
    whisper_model: Any = None,
    customer_id: Optional[str] = None,
) -> TranscriptionResult:
    """Transcribe audio via OpenAI Whisper API, Gemini audio fallback on 429, or local Whisper."""
    load_backend_env()

    if isinstance(audio_source, (bytes, bytearray)):
        audio_bytes = bytes(audio_source)
        actual_filename = filename
        input_meta: Dict[str, Any] = {"filename": filename, "bytes_length": len(audio_bytes)}
    else:
        path_obj = Path(audio_source)
        if not path_obj.exists():
            raise FileNotFoundError(f"Audio file not found: {path_obj}")
        audio_bytes = path_obj.read_bytes()
        actual_filename = path_obj.name
        input_meta = {"filename": path_obj.name, "path": str(path_obj)}

    whisper_mode = os.getenv("WHISPER_MODE", "api").strip().lower()
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    api_model = os.getenv("WHISPER_API_MODEL", DEFAULT_WHISPER_API_MODEL).strip() or DEFAULT_WHISPER_API_MODEL

    if whisper_model is None and whisper_mode != "local" and openai_key:
        try:
            raw_result = _transcribe_via_openai_api(
                audio_bytes=audio_bytes,
                filename=actual_filename,
                api_key=openai_key,
                language=language,
                api_model=api_model,
            )
            model_label = f"openai-{api_model}"
        except Exception as exc:
            err_msg = str(exc).lower()
            if ("429" in err_msg or "quota" in err_msg or "credits" in err_msg) and gemini_key:
                raw_result, model_label = _transcribe_via_gemini_audio(
                    audio_bytes=audio_bytes,
                    filename=actual_filename,
                    api_key=gemini_key,
                    language=language,
                )
            else:
                raise
    else:
        model = _get_whisper_model(model_size=model_size, whisper_model=whisper_model)
        temp_path: Optional[Path] = None
        try:
            if isinstance(audio_source, (bytes, bytearray)):
                suffix = Path(actual_filename).suffix or ".wav"
                with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                    tmp.write(audio_bytes)
                    temp_path = Path(tmp.name)
                target_path = str(temp_path)
            else:
                target_path = str(audio_source)

            transcribe_kwargs: Dict[str, Any] = {"task": "transcribe"}
            if language:
                transcribe_kwargs["language"] = language
            raw_result = model.transcribe(target_path, **transcribe_kwargs)
            model_label = f"whisper-local-{model_size}"
        finally:
            if temp_path is not None and temp_path.exists():
                temp_path.unlink(missing_ok=True)

    transcript = (raw_result.get("text") or "").strip()
    detected_lang = str(raw_result.get("language") or language or "unknown")
    confidence = _compute_whisper_confidence(raw_result)

    trace = log_trace(
        stage="voice_transcription",
        customer_id=customer_id,
        input_data=input_meta,
        extracted_output={"transcript": transcript, "language": detected_lang},
        confidence_score=confidence,
        model_name=model_label,
        model_response=raw_result,
    )

    return TranscriptionResult(
        transcript=transcript,
        language=detected_lang,
        confidence_score=confidence,
        trace_id=trace.trace_id,
    )


def process_voice_order(
    audio_source: Union[str, Path, bytes],
    filename: str = "audio.wav",
    customer_id: Optional[str] = None,
    language: Optional[str] = None,
    model_size: str = DEFAULT_WHISPER_MODEL,
    whisper_model: Any = None,
    gemini_client: Any = None,
) -> VoiceOrderResult:
    """Run Audio -> Whisper Speech-to-Text -> Gemini Order Extraction."""
    transcription = transcribe_audio(
        audio_source=audio_source,
        filename=filename,
        language=language,
        model_size=model_size,
        whisper_model=whisper_model,
        customer_id=customer_id,
    )
    if not transcription.transcript:
        raise ValueError("Whisper returned an empty transcript from the audio input")

    extraction = extract_order_from_text(
        text=transcription.transcript,
        customer_id=customer_id,
        client=gemini_client,
    )
    return VoiceOrderResult(transcription=transcription, extraction=extraction)
