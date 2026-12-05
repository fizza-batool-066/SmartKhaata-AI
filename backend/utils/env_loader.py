"""Lightweight .env loader for SmartKhaata-AI backend."""

from __future__ import annotations

import os
from pathlib import Path

_LOADED = False


def load_backend_env() -> None:
    """Load backend/.env into os.environ without overwriting existing variables."""
    global _LOADED
    if _LOADED:
        return
    _LOADED = True

    env_path = Path(__file__).resolve().parent.parent / ".env"
    if not env_path.exists():
        return

    try:
        from dotenv import load_dotenv

        load_dotenv(dotenv_path=env_path, override=False)
        return
    except ImportError:
        pass

    with env_path.open("r", encoding="utf-8") as handle:
        for raw_line in handle:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key:
                os.environ.setdefault(key, value)
