"""Thread-safe JSON file persistence helpers for SmartKhaata-AI."""

from __future__ import annotations

import json
import os
from pathlib import Path
from threading import Lock
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"

_FILE_LOCKS: dict[Path, Lock] = {}
_LOCKS_GUARD = Lock()


def _get_lock(file_path: Path) -> Lock:
    resolved = file_path.resolve()
    with _LOCKS_GUARD:
        if resolved not in _FILE_LOCKS:
            _FILE_LOCKS[resolved] = Lock()
        return _FILE_LOCKS[resolved]


def get_data_path(filename: str) -> Path:
    """Return the full path to a JSON file in the data directory."""
    return DATA_DIR / filename


def read_json(filename: str, default: Any = None) -> Any:
    """Read and parse a JSON file safely, returning default if missing."""
    file_path = get_data_path(filename)
    lock = _get_lock(file_path)
    with lock:
        if not file_path.exists():
            return [] if default is None else default
        with file_path.open("r", encoding="utf-8") as handle:
            content = handle.read().strip()
            if not content:
                return [] if default is None else default
            return json.loads(content)


def write_json(filename: str, data: Any) -> None:
    """Write data to a JSON file atomically with UTF-8 encoding."""
    file_path = get_data_path(filename)
    file_path.parent.mkdir(parents=True, exist_ok=True)
    lock = _get_lock(file_path)
    temp_path = file_path.with_suffix(".json.tmp")
    with lock:
        with temp_path.open("w", encoding="utf-8") as handle:
            json.dump(data, handle, indent=2, ensure_ascii=False)
            handle.write("\n")
        os.replace(temp_path, file_path)
