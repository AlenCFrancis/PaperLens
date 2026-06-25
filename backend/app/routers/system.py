from fastapi import APIRouter, Depends

from app.core.security import verify_auth
from app.services.ollama_service import OllamaError, validate_ollama
from app.services.vector_service import PineconeIndexError, PineconeVectorService

router = APIRouter(prefix="/system", tags=["system"])


@router.get("/validate")
def validate_system(user=Depends(verify_auth)):
    checks = {
        "ollama": {"ok": False, "message": ""},
        "pinecone": {"ok": False, "message": ""},
    }

    try:
        ollama = validate_ollama()
        checks["ollama"] = {
            "ok": True,
            "message": "Ollama is reachable and required models are installed.",
            "details": ollama,
        }
    except OllamaError as exc:
        checks["ollama"]["message"] = str(exc)

    try:
        pinecone = PineconeVectorService().validate_index()
        checks["pinecone"] = {
            "ok": True,
            "message": "Pinecone index is reachable and dimensions match.",
            "details": pinecone,
        }
    except PineconeIndexError as exc:
        checks["pinecone"]["message"] = str(exc)

    return {
        "ok": all(check["ok"] for check in checks.values()),
        "checks": checks,
    }
