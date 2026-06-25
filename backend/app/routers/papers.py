from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.core.config import get_settings
from app.core.security import verify_auth
from app.services.embedding_service import get_embedding_service
from app.services.ollama_service import OllamaError
from app.services.pdf_service import PDFProcessingError, process_pdf_bytes
from app.services.runtime_settings import get_runtime_settings
from app.services.supabase_service import get_supabase_client
from app.services.vector_service import PineconeIndexError, PineconeVectorService

router = APIRouter(prefix="/papers", tags=["papers"])


def _safe_filename(filename: str) -> str:
    stem = Path(filename).stem.strip().replace(" ", "-")
    safe_stem = "".join(char for char in stem if char.isalnum() or char in ("-", "_")) or "paper"
    return f"{safe_stem[:80]}.pdf"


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


def _update_paper(supabase, paper_id: str, values: dict) -> dict | None:
    response = supabase.table("papers").update(values).eq("id", paper_id).execute()
    if response.data:
        return response.data[0]
    return None


def _process_uploaded_paper(supabase, paper: dict, storage_path: str) -> dict:
    settings = get_settings()
    paper_id = paper["id"]

    _update_paper(supabase, paper_id, {"status": "processing"})

    try:
        pdf_bytes = supabase.storage.from_(settings.SUPABASE_PDF_BUCKET).download(storage_path)
        runtime = get_runtime_settings()
        processed_pdf = process_pdf_bytes(
            pdf_bytes=pdf_bytes,
            chunk_size_words=runtime["chunk_size_words"],
            chunk_overlap_words=runtime["chunk_overlap_words"],
            text_preview_chars=settings.PDF_TEXT_PREVIEW_CHARS,
        )

        chunk_rows = [
            {
                "paper_id": paper_id,
                "user_id": paper["user_id"],
                "chunk_index": chunk.chunk_index,
                "page_start": chunk.page_start,
                "page_end": chunk.page_end,
                "text_preview": chunk.text_preview,
            }
            for chunk in processed_pdf.chunks
        ]

        supabase.table("paper_chunks").delete().eq("paper_id", paper_id).execute()
        supabase.table("paper_chunks").insert(chunk_rows).execute()

        updated_paper = _update_paper(
            supabase,
            paper_id,
            {"status": "processed", "page_count": processed_pdf.page_count},
        )
        return updated_paper or {**paper, "status": "processed", "page_count": processed_pdf.page_count}
    except PDFProcessingError:
        _update_paper(supabase, paper_id, {"status": "failed"})
        raise
    except Exception as exc:
        _update_paper(supabase, paper_id, {"status": "failed"})
        raise PDFProcessingError("PDF processing failed after upload.") from exc


def _index_processed_paper(supabase, paper: dict) -> dict:
    paper_id = paper["id"]
    user_id = paper["user_id"]

    _update_paper(supabase, paper_id, {"status": "indexing"})

    try:
        chunks_response = (
            supabase.table("paper_chunks")
            .select("id,paper_id,user_id,chunk_index,page_start,page_end,text_preview")
            .eq("user_id", user_id)
            .eq("paper_id", paper_id)
            .order("chunk_index")
            .execute()
        )
        chunks = chunks_response.data or []
        if not chunks:
            raise PineconeIndexError("No paper chunks found to index.")

        embedding_service = get_embedding_service()
        vector_service = PineconeVectorService()
        vectors = []

        for chunk in chunks:
            vector_id = f"{paper_id}_{chunk['chunk_index']}"
            embedding = embedding_service.embed_text(chunk.get("text_preview") or "")
            vectors.append(
                {
                    "id": vector_id,
                    "values": embedding,
                    "metadata": {
                        "user_id": user_id,
                        "paper_id": paper_id,
                        "chunk_index": chunk["chunk_index"],
                        "page_start": chunk.get("page_start") or 0,
                        "page_end": chunk.get("page_end") or 0,
                        "text_preview": chunk.get("text_preview") or "",
                    },
                }
            )

        vector_service.upsert_vectors(vectors)
        for chunk in chunks:
            vector_id = f"{paper_id}_{chunk['chunk_index']}"
            supabase.table("paper_chunks").update({"pinecone_vector_id": vector_id}).eq("id", chunk["id"]).execute()

        updated_paper = _update_paper(supabase, paper_id, {"status": "indexed"})
        return updated_paper or {**paper, "status": "indexed"}
    except (OllamaError, PineconeIndexError):
        _update_paper(supabase, paper_id, {"status": "failed"})
        raise
    except Exception as exc:
        _update_paper(supabase, paper_id, {"status": "failed"})
        raise PineconeIndexError("Indexing failed after PDF processing.") from exc


@router.get("/")
def get_papers(user=Depends(verify_auth)):
    supabase = get_supabase_client()
    response = (
        supabase.table("papers")
        .select("id,title,original_filename,storage_path,status,page_count,file_size,created_at")
        .eq("user_id", user.id)
        .order("created_at", desc=True)
        .execute()
    )
    return {"papers": [_paper_response(row) for row in (response.data or [])]}


@router.post("/{paper_id}/index")
def index_paper(paper_id: str, user=Depends(verify_auth)):
    supabase = get_supabase_client()
    response = (
        supabase.table("papers")
        .select("id,user_id,title,original_filename,storage_path,status,page_count,file_size,created_at")
        .eq("id", paper_id)
        .eq("user_id", user.id)
        .limit(1)
        .execute()
    )

    paper = response.data[0] if response.data else None
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found.")
    if paper.get("status") not in ("processed", "indexed"):
        raise HTTPException(status_code=409, detail="Paper must be processed before indexing.")

    try:
        indexed_paper = _index_processed_paper(supabase, paper)
    except (OllamaError, PineconeIndexError) as exc:
        raise HTTPException(status_code=502, detail=f"Indexing failed: {exc}") from exc

    return {"paper": _paper_response(indexed_paper)}


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_paper(file: UploadFile = File(...), user=Depends(verify_auth)):
    settings = get_settings()
    max_bytes = settings.MAX_PDF_UPLOAD_MB * 1024 * 1024

    filename = file.filename or ""
    is_pdf_name = filename.lower().endswith(".pdf")
    is_pdf_type = file.content_type in ("application/pdf", "application/x-pdf")
    if not is_pdf_name or not is_pdf_type:
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"PDF must be {settings.MAX_PDF_UPLOAD_MB} MB or smaller.",
        )
    if not content.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid PDF.")

    safe_filename = _safe_filename(filename)
    today = datetime.now(timezone.utc).strftime("%Y/%m/%d")
    storage_path = f"{user.id}/{today}/{uuid4()}-{safe_filename}"

    supabase = get_supabase_client()
    try:
        supabase.storage.from_(settings.SUPABASE_PDF_BUCKET).upload(
            storage_path,
            content,
            {"content-type": "application/pdf", "upsert": "false"},
        )

        paper_payload = {
            "user_id": user.id,
            "title": Path(filename).stem or safe_filename,
            "original_filename": filename,
            "storage_path": storage_path,
            "status": "uploaded",
            "file_size": len(content),
        }
        response = supabase.table("papers").insert(paper_payload).execute()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Upload failed: {exc}") from exc

    if not response.data:
        raise HTTPException(status_code=502, detail="Upload succeeded, but paper record was not created.")

    paper = response.data[0]
    try:
        processed_paper = _process_uploaded_paper(supabase, paper, storage_path)
    except PDFProcessingError as exc:
        raise HTTPException(
            status_code=422,
            detail=f"PDF was uploaded, but processing failed: {exc}",
        ) from exc
    try:
        indexed_paper = _index_processed_paper(supabase, processed_paper)
    except (OllamaError, PineconeIndexError) as exc:
        raise HTTPException(
            status_code=502,
            detail=f"PDF was processed, but indexing failed: {exc}",
        ) from exc

    return {"paper": _paper_response(indexed_paper)}
