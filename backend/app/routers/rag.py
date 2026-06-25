from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.security import verify_auth
from app.services.rag_service import RAGError, answer_question
from app.services.supabase_service import get_supabase_client

router = APIRouter(prefix="/rag", tags=["rag"])


class RAGQueryRequest(BaseModel):
    paper_id: str
    question: str
    conversation_id: str | None = None


@router.post("/query")
def query_rag(payload: RAGQueryRequest, user=Depends(verify_auth)):
    supabase = get_supabase_client()
    try:
        result = answer_question(
            supabase=supabase,
            user_id=user.id,
            paper_id=payload.paper_id,
            question=payload.question,
            conversation_id=payload.conversation_id,
        )
    except RAGError as exc:
        message = str(exc)
        status_code = 409 if "indexed" in message else 400
        raise HTTPException(status_code=status_code, detail=message) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Ask Paper failed: {exc}") from exc

    return {
        "answer": result.answer,
        "conversation_id": result.conversation_id,
        "citations": [citation.__dict__ for citation in result.citations],
    }
