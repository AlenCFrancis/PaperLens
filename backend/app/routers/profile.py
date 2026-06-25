from fastapi import APIRouter, Depends, HTTPException
from app.core.security import verify_auth
from app.services.supabase_service import get_supabase_client
from app.services.vector_service import PineconeVectorService

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("/me")
def get_profile(user=Depends(verify_auth)):
    metadata = user.user_metadata or {}
    name = metadata.get("name") or metadata.get("full_name") or ""
    return {
        "id": user.id,
        "email": user.email,
        "name": name,
    }


@router.delete("/account")
def delete_account(user=Depends(verify_auth)):
    supabase = get_supabase_client()
    try:
        papers = (
            supabase.table("papers")
            .select("storage_path")
            .eq("user_id", user.id)
            .execute()
        )
        paths = [
            item.get("storage_path")
            for item in (papers.data or [])
            if item.get("storage_path")
        ]
        if paths:
            supabase.storage.from_("paperlens-pdfs").remove(paths)

        try:
            PineconeVectorService().delete_user_vectors(user.id)
        except Exception:
            pass

        supabase.auth.admin.delete_user(user.id)
        return {"status": "deleted"}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Account deletion failed: {exc}")
