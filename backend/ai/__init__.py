"""AI understanding package for SmartKhaata-AI."""

from utils.env_loader import load_backend_env

load_backend_env()

from ai.extractor import ExtractionOutput, extract_order_from_text
from ai.image_ocr import ImageOrderResult, OCRTextResult, extract_text_from_image, process_handwritten_list
from ai.product_matcher import ProductMatchResult, match_product
from ai.risk_detector import AIRiskAssessment, assess_message_risk
from ai.speech_to_text import TranscriptionResult, VoiceOrderResult, process_voice_order, transcribe_audio
from ai.trace_logger import AITraceEntry, get_traces, log_trace

__all__ = [
    "AIRiskAssessment",
    "AITraceEntry",
    "ExtractionOutput",
    "ImageOrderResult",
    "OCRTextResult",
    "ProductMatchResult",
    "TranscriptionResult",
    "VoiceOrderResult",
    "assess_message_risk",
    "extract_order_from_text",
    "extract_text_from_image",
    "get_traces",
    "log_trace",
    "match_product",
    "process_handwritten_list",
    "process_voice_order",
    "transcribe_audio",
]
