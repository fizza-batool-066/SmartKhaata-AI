"""FastAPI entry point for SmartKhaata-AI backend."""

from __future__ import annotations

from utils.env_loader import load_backend_env

load_backend_env()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api import ai, customers, dashboard, orders, products

app = FastAPI(
    title="SmartKhaata-AI Backend",
    description=(
        "Kiryana Store AI + deterministic backend: Gemini 2.5 Flash & Whisper extraction "
        "plus deterministic inventory, bulk pricing, credit (khaata), risk rules, and invoices."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products.router)
app.include_router(customers.router)
app.include_router(orders.router)
app.include_router(dashboard.router)
app.include_router(ai.router)


@app.get("/", tags=["Health"], summary="Health check")
def health_check() -> dict[str, str]:
    """Verify the SmartKhaata-AI backend is running."""
    return {
        "service": "SmartKhaata-AI Backend",
        "status": "running",
        "docs": "/docs",
    }
