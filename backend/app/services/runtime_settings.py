import json
from pathlib import Path
from urllib.parse import urlparse

from app.core.config import get_settings

SETTINGS_FILE = Path(__file__).resolve().parents[2] / "runtime_settings.json"


def _defaults() -> dict:
    settings = get_settings()
    return {
        "ollama_base_url": settings.OLLAMA_BASE_URL,
        "chunk_size_words": settings.PDF_CHUNK_SIZE_WORDS,
        "chunk_overlap_words": settings.PDF_CHUNK_OVERLAP_WORDS,
    }


def _read_file() -> dict:
    if not SETTINGS_FILE.exists():
        return {}
    try:
        return json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _validate(values: dict) -> dict:
    current = {**_defaults(), **_read_file(), **values}
    parsed = urlparse(str(current["ollama_base_url"]).strip())
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("Ollama Base URL must be a valid http or https URL.")

    chunk_size = int(current["chunk_size_words"])
    chunk_overlap = int(current["chunk_overlap_words"])
    if chunk_size < 200 or chunk_size > 1000:
        raise ValueError("Chunk size must be between 200 and 1000.")
    if chunk_overlap < 0 or chunk_overlap >= chunk_size:
        raise ValueError("Chunk overlap must be smaller than chunk size.")
    if chunk_overlap > 400:
        raise ValueError("Chunk overlap must be 400 or lower.")

    return {
        "ollama_base_url": str(current["ollama_base_url"]).strip().rstrip("/"),
        "chunk_size_words": chunk_size,
        "chunk_overlap_words": chunk_overlap,
    }


def get_runtime_settings() -> dict:
    return _validate({})


def update_runtime_settings(values: dict) -> dict:
    updated = _validate(values)
    SETTINGS_FILE.write_text(json.dumps(updated, indent=2), encoding="utf-8")
    return updated
