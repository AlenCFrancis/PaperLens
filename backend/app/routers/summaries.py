from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.security import verify_auth
from app.services.summary_service import SummaryError, get_or_generate_summary
from app.services.supabase_service import get_supabase_client

router = APIRouter(prefix="/summaries", tags=["summaries"])


class SummaryRequest(BaseModel):
    regenerate: bool = False


@router.get("/{paper_id}")
def get_summary(paper_id: str, user=Depends(verify_auth)):
    supabase = get_supabase_client()
    try:
        summary = get_or_generate_summary(supabase, user.id, paper_id, regenerate=False)
    except SummaryError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {"summary": summary}


@router.post("/{paper_id}")
def generate_summary(paper_id: str, payload: SummaryRequest, user=Depends(verify_auth)):
    supabase = get_supabase_client()
    try:
        summary = get_or_generate_summary(supabase, user.id, paper_id, regenerate=payload.regenerate)
    except SummaryError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {"summary": summary}
