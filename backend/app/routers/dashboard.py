from fastapi import APIRouter, Depends, HTTPException

from app.core.security import verify_auth
from app.services.supabase_service import get_supabase_client

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

SUMMARY_PROMPTS = {"Summarize paper", "Regenerate paper summary"}


def _paper_response(row: dict) -> dict:
    return {
        "id": row.get("id"),
        "title": row.get("title"),
        "original_filename": row.get("original_filename"),
        "storage_path": row.get("storage_path"),
        "status": row.get("status"),
        "file_size": row.get("file_size"),
        "page_count": row.get("page_count"),
        "created_at": row.get("created_at"),
    }


@router.get("/")
def get_dashboard(user=Depends(verify_auth)):
    supabase = get_supabase_client()

    try:
        papers_response = (
            supabase.table("papers")
            .select("id,title,original_filename,storage_path,status,page_count,file_size,created_at")
            .eq("user_id", user.id)
            .order("created_at", desc=True)
            .execute()
        )
        papers = papers_response.data or []

        conversations_response = (
            supabase.table("conversations")
            .select("id,paper_id,title,created_at,updated_at")
            .eq("user_id", user.id)
            .order("updated_at", desc=True)
            .execute()
        )
        conversations = conversations_response.data or []
        conversation_ids = [conversation["id"] for conversation in conversations]
        paper_by_id = {paper["id"]: paper for paper in papers}
        conversation_by_id = {conversation["id"]: conversation for conversation in conversations}

        questions = []
        if conversation_ids:
            messages_response = (
                supabase.table("messages")
                .select("id,conversation_id,role,content,created_at")
                .eq("user_id", user.id)
                .eq("role", "user")
                .in_("conversation_id", conversation_ids)
                .order("created_at", desc=True)
                .execute()
            )
            for message in messages_response.data or []:
                content = message.get("content") or ""
                if content in SUMMARY_PROMPTS:
                    continue

                conversation = conversation_by_id.get(message.get("conversation_id"), {})
                paper = paper_by_id.get(conversation.get("paper_id"), {})
                questions.append(
                    {
                        "id": message.get("id"),
                        "conversation_id": message.get("conversation_id"),
                        "paper_id": conversation.get("paper_id"),
                        "text": content,
                        "timestamp": message.get("created_at"),
                        "source": paper.get("title") or paper.get("original_filename") or "Paper",
                    }
                )

        summaries_response = (
            supabase.table("paper_summaries")
            .select("id")
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Supabase dashboard query failed: {exc}") from exc

    return {
        "stats": {
            "papers_uploaded": len(papers),
            "questions_asked": len(questions),
            "indexed_papers": len([paper for paper in papers if paper.get("status") == "indexed"]),
            "summaries_generated": len(summaries_response.data or []),
        },
        "recent_papers": [_paper_response(paper) for paper in papers[:6]],
        "recent_questions": questions[:6],
    }
