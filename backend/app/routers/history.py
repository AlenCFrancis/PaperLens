from fastapi import APIRouter, Depends, HTTPException

router = APIRouter(prefix="/history", tags=["history"])


from app.core.security import verify_auth
from app.services.supabase_service import get_supabase_client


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
def get_history(user=Depends(verify_auth)):
    supabase = get_supabase_client()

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
        .select("id,user_id,paper_id,title,created_at,updated_at")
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
            .select("id,conversation_id,user_id,role,content,citations,created_at")
            .eq("user_id", user.id)
            .eq("role", "user")
            .in_("conversation_id", conversation_ids)
            .order("created_at", desc=True)
            .execute()
        )

        for message in messages_response.data or []:
            conversation = conversation_by_id.get(message["conversation_id"], {})
            paper = paper_by_id.get(conversation.get("paper_id"), {})
            questions.append(
                {
                    "id": message["id"],
                    "conversation_id": message["conversation_id"],
                    "paper_id": conversation.get("paper_id"),
                    "text": message.get("content"),
                    "timestamp": message.get("created_at"),
                    "source": paper.get("original_filename") or paper.get("title") or "Paper",
                }
            )

    return {
        "papers": [_paper_response(paper) for paper in papers],
        "questions": questions,
    }


@router.get("/conversations/{conversation_id}")
def get_conversation(conversation_id: str, user=Depends(verify_auth)):
    supabase = get_supabase_client()

    conversation_response = (
        supabase.table("conversations")
        .select("id,user_id,paper_id,title,created_at,updated_at")
        .eq("id", conversation_id)
        .eq("user_id", user.id)
        .limit(1)
        .execute()
    )
    conversation = conversation_response.data[0] if conversation_response.data else None
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    messages_response = (
        supabase.table("messages")
        .select("id,conversation_id,user_id,role,content,citations,created_at")
        .eq("conversation_id", conversation_id)
        .eq("user_id", user.id)
        .order("created_at")
        .execute()
    )

    return {
        "conversation": conversation,
        "messages": messages_response.data or [],
    }


@router.get("/papers/{paper_id}/conversation")
def get_latest_conversation_for_paper(paper_id: str, user=Depends(verify_auth)):
    supabase = get_supabase_client()

    paper_response = (
        supabase.table("papers")
        .select("id")
        .eq("id", paper_id)
        .eq("user_id", user.id)
        .limit(1)
        .execute()
    )
    if not paper_response.data:
        raise HTTPException(status_code=404, detail="Paper not found.")

    conversation_response = (
        supabase.table("conversations")
        .select("id,user_id,paper_id,title,created_at,updated_at")
        .eq("paper_id", paper_id)
        .eq("user_id", user.id)
        .order("updated_at", desc=True)
        .limit(1)
        .execute()
    )
    conversation = conversation_response.data[0] if conversation_response.data else None
    if not conversation:
        return {"conversation": None, "messages": []}

    messages_response = (
        supabase.table("messages")
        .select("id,conversation_id,user_id,role,content,citations,created_at")
        .eq("conversation_id", conversation["id"])
        .eq("user_id", user.id)
        .order("created_at")
        .execute()
    )

    return {
        "conversation": conversation,
        "messages": messages_response.data or [],
    }
