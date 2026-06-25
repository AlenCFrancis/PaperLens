from uuid import uuid4

from app.core.config import get_settings
from app.services.ollama_service import OllamaError, OllamaGenerationService


class SummaryError(Exception):
    """Raised when a paper summary cannot be generated or loaded."""


SUMMARY_SYSTEM = (
    "You are PaperLens, a careful academic summarizer. Use only the provided paper chunks. "
    "Do not invent claims, authors, results, datasets, numbers, or citations. "
    "If a section is not supported by the chunks, say that the paper chunks do not provide enough detail."
)


FINAL_SUMMARY_TEMPLATE = """Create a structured summary using exactly these headings:

1. Overview
2. Research Objective
3. Methodology
4. Key Findings
5. Limitations
6. Important Terms
7. Conclusion

Use concise bullet points under each heading where helpful.
Use only the chunk summaries below.

Chunk summaries:
{chunk_summaries}
"""


def _chunk_groups(chunks: list[dict], group_size: int, max_chars: int) -> list[list[dict]]:
    groups: list[list[dict]] = []
    current: list[dict] = []
    current_chars = 0

    for chunk in chunks:
        text = chunk.get("text_preview") or ""
        next_size = current_chars + len(text)
        if current and (len(current) >= group_size or next_size > max_chars):
            groups.append(current)
            current = []
            current_chars = 0

        current.append(chunk)
        current_chars += len(text)

    if current:
        groups.append(current)

    return groups


def _format_group(group: list[dict]) -> str:
    blocks = []
    for chunk in group:
        blocks.append(
            "\n".join(
                [
                    f"[chunk {chunk.get('chunk_index')} | pages {chunk.get('page_start')}-{chunk.get('page_end')}]",
                    chunk.get("text_preview") or "",
                ]
            )
        )
    return "\n\n".join(blocks)


def _get_existing_summary(supabase, user_id: str, paper_id: str) -> dict | None:
    response = (
        supabase.table("paper_summaries")
        .select("id,user_id,paper_id,summary,created_at,updated_at")
        .eq("user_id", user_id)
        .eq("paper_id", paper_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    return response.data[0] if response.data else None


def _save_summary(supabase, user_id: str, paper_id: str, summary: str) -> dict:
    existing = _get_existing_summary(supabase, user_id, paper_id)
    if existing:
        response = (
            supabase.table("paper_summaries")
            .update({"summary": summary})
            .eq("id", existing["id"])
            .execute()
        )
    else:
        response = (
            supabase.table("paper_summaries")
            .insert({"user_id": user_id, "paper_id": paper_id, "summary": summary})
            .execute()
        )

    if not response.data:
        raise SummaryError("Could not save paper summary.")
    return response.data[0]


def _save_summary_history_event(supabase, user_id: str, paper_id: str, summary: str) -> None:
    conversation_response = (
        supabase.table("conversations")
        .insert(
            {
                "id": str(uuid4()),
                "user_id": user_id,
                "paper_id": paper_id,
                "title": "Summarize paper",
            }
        )
        .execute()
    )
    if not conversation_response.data:
        return

    conversation_id = conversation_response.data[0]["id"]
    supabase.table("messages").insert(
        [
            {
                "conversation_id": conversation_id,
                "user_id": user_id,
                "role": "user",
                "content": "Summarize paper",
            },
            {
                "conversation_id": conversation_id,
                "user_id": user_id,
                "role": "assistant",
                "content": summary,
                "citations": None,
            },
        ]
    ).execute()


def get_or_generate_summary(supabase, user_id: str, paper_id: str, regenerate: bool = False, save_history: bool = True) -> dict:
    paper_response = (
        supabase.table("papers")
        .select("id,user_id,title,original_filename,status")
        .eq("id", paper_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    paper = paper_response.data[0] if paper_response.data else None
    if not paper:
        raise SummaryError("Paper not found.")
    if paper.get("status") != "indexed":
        raise SummaryError("Only indexed papers can be summarized.")

    existing = _get_existing_summary(supabase, user_id, paper_id)
    if existing and not regenerate:
        return {**existing, "from_cache": True}

    chunks_response = (
        supabase.table("paper_chunks")
        .select("chunk_index,page_start,page_end,text_preview")
        .eq("user_id", user_id)
        .eq("paper_id", paper_id)
        .order("chunk_index")
        .execute()
    )
    chunks = chunks_response.data or []
    if not chunks:
        raise SummaryError("No chunks found for this paper.")

    settings = get_settings()
    ollama = OllamaGenerationService()
    group_summaries = []

    try:
        for group_number, group in enumerate(
            _chunk_groups(chunks, settings.SUMMARY_CHUNKS_PER_GROUP, settings.SUMMARY_MAX_GROUP_CHARS),
            start=1,
        ):
            group_prompt = (
                f"Summarize chunk group {group_number} of an academic paper.\n"
                "Capture objective, methods, findings, limitations, terms, and conclusion if present.\n\n"
                f"{_format_group(group)}"
            )
            group_summaries.append(ollama.generate(group_prompt, system=SUMMARY_SYSTEM))

        final_summary = ollama.generate(
            FINAL_SUMMARY_TEMPLATE.format(chunk_summaries="\n\n".join(group_summaries)),
            system=SUMMARY_SYSTEM,
        )
    except OllamaError as exc:
        raise SummaryError(f"Ollama summary generation failed: {exc}") from exc

    saved_summary = _save_summary(supabase, user_id, paper_id, final_summary)
    if save_history:
        _save_summary_history_event(supabase, user_id, paper_id, final_summary)
    return {**saved_summary, "from_cache": False}
