from dataclasses import dataclass
from uuid import uuid4

from app.core.config import get_settings
from app.services.embedding_service import get_embedding_service
from app.services.ollama_service import OllamaError, generate_answer
from app.services.summary_service import SummaryError, get_or_generate_summary
from app.services.vector_service import PineconeVectorService

FALLBACK_ANSWER = "The uploaded paper does not contain enough information to answer this."
UNRELATED_ANSWER = "I’m mainly designed to help with your uploaded paper. Ask me about the paper’s methodology, findings, limitations, or summary."

CASUAL_RESPONSES = {
    "hello": "Hi! I am ready to help with this paper. Ask me a question about the research, or use Summarize Paper for a structured overview.",
    "hi": "Hi! Ask me anything about the selected paper and I will answer using its indexed chunks.",
    "hey": "Hey! I can help you explore this paper. Try asking about its objective, methodology, findings, or limitations.",
    "hii": "Hi! Ask me anything about the selected paper and I will keep the answer grounded in the uploaded PDF.",
    "thanks": "You're welcome! Send another paper question whenever you are ready.",
    "thank you": "You're welcome! I can keep helping with this paper.",
    "thankyou": "You're welcome! I can keep helping with this paper.",
    "ok": "Got it. Ask me a question about the selected paper whenever you are ready.",
    "okay": "Got it. Ask me a question about the selected paper whenever you are ready.",
    "bye": "Goodbye! Your paper and conversation history will stay saved here.",
}

GREETING_WORDS = {"hello", "hi", "hey", "hii", "yo"}
GREETING_FILLERS = {"there", "paperlens", "bot", "assistant", "again", "friend"}
SUMMARY_TERMS = {"summarize", "summary", "overview", "brief", "recap"}
PAPER_TERMS = {
    "paper",
    "abstract",
    "method",
    "methods",
    "methodology",
    "finding",
    "findings",
    "result",
    "results",
    "dataset",
    "data",
    "limitation",
    "limitations",
    "conclusion",
    "objective",
    "author",
    "section",
    "figure",
    "table",
    "experiment",
    "approach",
    "model",
    "algorithm",
    "term",
    "terms",
    "claim",
    "claims",
    "citation",
    "citations",
    "explain",
}
UNRELATED_PATTERNS = {
    "capital of",
    "weather",
    "stock price",
    "sports score",
    "latest news",
    "who is the president",
    "write code",
    "make a poem",
    "tell me a joke",
}


class RAGError(Exception):
    """Raised when RAG answering cannot complete safely."""


@dataclass
class Citation:
    source: str
    text: str
    page: int
    page_start: int
    page_end: int
    chunk_index: int
    score: float


@dataclass
class RAGAnswer:
    answer: str
    citations: list[Citation]
    conversation_id: str


def _build_context(citations: list[Citation]) -> str:
    blocks = []
    for citation in citations:
        blocks.append(
            "\n".join(
                [
                    f"[chunk {citation.chunk_index} | pages {citation.page_start}-{citation.page_end} | score {citation.score:.3f}]",
                    citation.text,
                ]
            )
        )
    return "\n\n".join(blocks)


def _citation_from_match(paper: dict, match: dict) -> Citation:
    metadata = match.get("metadata") or {}
    return Citation(
        source=paper.get("original_filename") or paper.get("title") or "Paper",
        text=(metadata.get("text_preview") or "")[:1200],
        page=int(metadata.get("page_start") or 0),
        page_start=int(metadata.get("page_start") or 0),
        page_end=int(metadata.get("page_end") or 0),
        chunk_index=int(metadata.get("chunk_index") or 0),
        score=float(match.get("score") or 0),
    )


def _lexical_chunk_matches(supabase, user_id: str, paper_id: str, question: str, top_k: int) -> list[dict]:
    terms = {
        term.strip(".,;:!?()[]{}\"'").lower()
        for term in question.split()
        if len(term.strip(".,;:!?()[]{}\"'")) > 3
    }
    if not terms:
        return []

    chunks_response = (
        supabase.table("paper_chunks")
        .select("chunk_index,page_start,page_end,text_preview")
        .eq("user_id", user_id)
        .eq("paper_id", paper_id)
        .order("chunk_index")
        .execute()
    )

    scored = []
    for chunk in chunks_response.data or []:
        text = (chunk.get("text_preview") or "").lower()
        hits = sum(1 for term in terms if term in text)
        if hits:
            scored.append(
                {
                    "score": hits / max(len(terms), 1),
                    "metadata": {
                        "chunk_index": chunk.get("chunk_index") or 0,
                        "page_start": chunk.get("page_start") or 0,
                        "page_end": chunk.get("page_end") or 0,
                        "text_preview": chunk.get("text_preview") or "",
                    },
                }
            )

    scored.sort(key=lambda match: match["score"], reverse=True)
    return scored[:top_k]


def _generate_answer(question: str, citations: list[Citation]) -> str:
    context = _build_context(citations)
    if not context.strip():
        return FALLBACK_ANSWER

    try:
        return generate_answer(question, context)
    except OllamaError as exc:
        raise RAGError(f"Ollama answer generation failed: {exc}") from exc


def _normalize_message(message: str) -> tuple[str, list[str]]:
    normalized = message.lower().strip()
    normalized = normalized.strip(".,!?;:()[]{}\"'")
    normalized = " ".join(normalized.split())
    tokens = [token.strip(".,!?;:()[]{}\"'") for token in normalized.split()]
    tokens = [token for token in tokens if token]
    return normalized, tokens


def detect_query_type(message: str) -> str:
    normalized, tokens = _normalize_message(message)

    if not normalized:
        return "casual"

    if normalized in CASUAL_RESPONSES:
        return "casual"

    if tokens and tokens[0] in GREETING_WORDS and set(tokens[1:]).issubset(GREETING_FILLERS):
        return "casual"

    if (
        normalized.startswith("good morning")
        or normalized.startswith("good afternoon")
        or normalized.startswith("good evening")
        or normalized.startswith("thanks ")
        or normalized.startswith("thank you ")
        or normalized in {"how are you", "how are you doing", "who are you", "what can you do"}
    ):
        return "casual"

    if any(term in tokens for term in SUMMARY_TERMS) or normalized.startswith("summarize"):
        return "summary_request"

    if any(pattern in normalized for pattern in UNRELATED_PATTERNS):
        return "unrelated"

    if any(term in tokens for term in PAPER_TERMS):
        return "paper_question"

    return "paper_question"


def _casual_response(question: str) -> str | None:
    normalized, tokens = _normalize_message(question)

    if normalized in CASUAL_RESPONSES:
        return CASUAL_RESPONSES[normalized]

    if tokens and tokens[0] in GREETING_WORDS and set(tokens[1:]).issubset(GREETING_FILLERS):
        return CASUAL_RESPONSES.get(
            tokens[0],
            "Hi! Ask me anything about the selected paper and I will answer using its indexed chunks.",
        )

    if normalized.startswith("good morning") or normalized.startswith("good afternoon") or normalized.startswith("good evening"):
        return "Hello! I am ready to help with the selected paper whenever you are ready."

    if normalized.startswith("thanks ") or normalized.startswith("thank you "):
        return "You're welcome! I can keep helping with this paper."

    if normalized in {"how are you", "how are you doing", "what can you do"}:
        return (
            "I am ready to help with the selected paper. You can ask about the paper's objective, "
            "methods, findings, limitations, terms, or conclusion."
        )
    if normalized == "who are you":
        return "I am PaperLens, a research paper assistant that helps summarize and answer questions about your uploaded PDFs."

    return "Hi! Upload or select a paper and I can help you summarize it or answer questions from it."


def _get_or_create_conversation(supabase, user_id: str, paper_id: str, question: str, conversation_id: str | None) -> str:
    if conversation_id:
        response = (
            supabase.table("conversations")
            .select("id")
            .eq("id", conversation_id)
            .eq("user_id", user_id)
            .eq("paper_id", paper_id)
            .limit(1)
            .execute()
        )
        if response.data:
            return conversation_id

    response = (
        supabase.table("conversations")
        .insert(
            {
                "id": str(uuid4()),
                "user_id": user_id,
                "paper_id": paper_id,
                "title": question[:80],
            }
        )
        .execute()
    )
    if not response.data:
        raise RAGError("Could not create conversation.")
    return response.data[0]["id"]


def _save_message(supabase, conversation_id: str, user_id: str, role: str, content: str, citations: list[dict] | None = None) -> None:
    supabase.table("messages").insert(
        {
            "conversation_id": conversation_id,
            "user_id": user_id,
            "role": role,
            "content": content,
            "citations": citations,
        }
    ).execute()


def answer_question(supabase, user_id: str, paper_id: str, question: str, conversation_id: str | None = None) -> RAGAnswer:
    settings = get_settings()
    clean_question = question.strip()
    if not clean_question:
        raise RAGError("Question cannot be empty.")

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
        raise RAGError("Paper not found.")
    if paper.get("status") != "indexed":
        raise RAGError("Only indexed papers can be queried.")

    query_type = detect_query_type(clean_question)
    if query_type == "casual":
        casual_answer = _casual_response(clean_question) or CASUAL_RESPONSES["hello"]
        saved_conversation_id = _get_or_create_conversation(
            supabase=supabase,
            user_id=user_id,
            paper_id=paper_id,
            question=clean_question,
            conversation_id=conversation_id,
        )
        _save_message(supabase, saved_conversation_id, user_id, "user", clean_question)
        _save_message(supabase, saved_conversation_id, user_id, "assistant", casual_answer, None)
        supabase.table("conversations").update({"title": clean_question[:80]}).eq("id", saved_conversation_id).execute()
        return RAGAnswer(answer=casual_answer, citations=[], conversation_id=saved_conversation_id)

    if query_type == "unrelated":
        saved_conversation_id = _get_or_create_conversation(
            supabase=supabase,
            user_id=user_id,
            paper_id=paper_id,
            question=clean_question,
            conversation_id=conversation_id,
        )
        _save_message(supabase, saved_conversation_id, user_id, "user", clean_question)
        _save_message(supabase, saved_conversation_id, user_id, "assistant", UNRELATED_ANSWER, None)
        supabase.table("conversations").update({"title": clean_question[:80]}).eq("id", saved_conversation_id).execute()
        return RAGAnswer(answer=UNRELATED_ANSWER, citations=[], conversation_id=saved_conversation_id)

    if query_type == "summary_request":
        try:
            summary = get_or_generate_summary(
                supabase,
                user_id,
                paper_id,
                regenerate="regenerate" in clean_question.lower(),
                save_history=False,
            )
        except SummaryError as exc:
            raise RAGError(str(exc)) from exc

        saved_conversation_id = _get_or_create_conversation(
            supabase=supabase,
            user_id=user_id,
            paper_id=paper_id,
            question=clean_question,
            conversation_id=conversation_id,
        )
        _save_message(supabase, saved_conversation_id, user_id, "user", clean_question)
        _save_message(supabase, saved_conversation_id, user_id, "assistant", summary["summary"], None)
        supabase.table("conversations").update({"title": clean_question[:80]}).eq("id", saved_conversation_id).execute()
        return RAGAnswer(answer=summary["summary"], citations=[], conversation_id=saved_conversation_id)

    try:
        query_embedding = get_embedding_service().embed_text(clean_question, task_type="RETRIEVAL_QUERY")
    except Exception as exc:
        raise RAGError(str(exc)) from exc
    matches = PineconeVectorService().query_by_paper(
        query_vector=query_embedding,
        user_id=user_id,
        paper_id=paper_id,
        top_k=settings.RAG_TOP_K,
    )

    strong_matches = [match for match in matches if float(match["score"]) >= settings.RAG_MIN_SCORE]
    selected_matches = strong_matches or matches[: min(settings.RAG_TOP_K, 3)]
    if not selected_matches:
        selected_matches = _lexical_chunk_matches(supabase, user_id, paper_id, clean_question, settings.RAG_TOP_K)

    citations = [_citation_from_match(paper, match) for match in selected_matches]
    if not citations:
        raise RAGError("No relevant paper context found")

    answer = _generate_answer(clean_question, citations)
    if answer.strip() == FALLBACK_ANSWER:
        citations = []

    saved_conversation_id = _get_or_create_conversation(
        supabase=supabase,
        user_id=user_id,
        paper_id=paper_id,
        question=clean_question,
        conversation_id=conversation_id,
    )

    citation_payload = [citation.__dict__ for citation in citations] if citations else None
    _save_message(supabase, saved_conversation_id, user_id, "user", clean_question)
    _save_message(supabase, saved_conversation_id, user_id, "assistant", answer, citation_payload)
    supabase.table("conversations").update({"title": clean_question[:80]}).eq("id", saved_conversation_id).execute()

    return RAGAnswer(answer=answer, citations=citations, conversation_id=saved_conversation_id)
