from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.security import verify_auth
from app.services.runtime_settings import get_runtime_settings, update_runtime_settings
from app.services.supabase_service import get_supabase_client

router = APIRouter(prefix="/settings", tags=["settings"])


class RuntimeSettingsPayload(BaseModel):
    ollama_base_url: str
    chunk_size_words: int
    chunk_overlap_words: int


def _storage_usage(user_id: str) -> dict:
    supabase = get_supabase_client()
    response = (
        supabase.table("papers")
        .select("file_size")
        .eq("user_id", user_id)
        .execute()
    )
    used = sum(int(row.get("file_size") or 0) for row in (response.data or []))
    return {
        "used_bytes": used,
        "display_limit_bytes": 1024 * 1024 * 1024,
    }


def _response(user_id: str) -> dict:
    settings = get_settings()
    runtime = get_runtime_settings()
    return {
        "ollama_base_url": runtime["ollama_base_url"],
        "chunk_size_words": runtime["chunk_size_words"],
        "chunk_overlap_words": runtime["chunk_overlap_words"],
        "ollama_chat_model": settings.OLLAMA_CHAT_MODEL,
        "ollama_embed_model": settings.OLLAMA_EMBED_MODEL,
        "storage_usage": _storage_usage(user_id),
    }


@router.get("/")
def read_settings(user=Depends(verify_auth)):
    return _response(user.id)


@router.put("/")
def save_settings(payload: RuntimeSettingsPayload, user=Depends(verify_auth)):
    try:
        update_runtime_settings(payload.dict())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return _response(user.id)
