import re
from dataclasses import dataclass

import fitz


class PDFProcessingError(Exception):
    """Raised when a PDF cannot be text-extracted into usable chunks."""


@dataclass
class TextChunk:
    chunk_index: int
    page_start: int
    page_end: int
    text_preview: str


@dataclass
class ProcessedPDF:
    page_count: int
    chunks: list[TextChunk]


def _normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def _extract_page_words(pdf_bytes: bytes) -> tuple[int, list[tuple[str, int]]]:
    try:
        document = fitz.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise PDFProcessingError("Could not open the uploaded PDF.") from exc

    try:
        page_count = document.page_count
        words_with_pages: list[tuple[str, int]] = []

        for page_index in range(page_count):
            page = document.load_page(page_index)
            text = _normalize_text(page.get_text("text"))
            if not text:
                continue

            page_number = page_index + 1
            words_with_pages.extend((word, page_number) for word in text.split())

        return page_count, words_with_pages
    finally:
        document.close()


def _build_chunks(
    words_with_pages: list[tuple[str, int]],
    chunk_size_words: int,
    chunk_overlap_words: int,
    text_preview_chars: int,
) -> list[TextChunk]:
    if chunk_size_words <= 0:
        raise PDFProcessingError("PDF chunk size must be greater than zero.")

    overlap = max(0, min(chunk_overlap_words, chunk_size_words - 1))
    step = chunk_size_words - overlap
    chunks: list[TextChunk] = []

    for start in range(0, len(words_with_pages), step):
        window = words_with_pages[start : start + chunk_size_words]
        if not window:
            break

        text = " ".join(word for word, _page in window)
        chunks.append(
            TextChunk(
                chunk_index=len(chunks),
                page_start=window[0][1],
                page_end=window[-1][1],
                text_preview=text[:text_preview_chars],
            )
        )

        if start + chunk_size_words >= len(words_with_pages):
            break

    return chunks


def process_pdf_bytes(
    pdf_bytes: bytes,
    chunk_size_words: int,
    chunk_overlap_words: int,
    text_preview_chars: int,
) -> ProcessedPDF:
    page_count, words_with_pages = _extract_page_words(pdf_bytes)

    if page_count == 0:
        raise PDFProcessingError("The uploaded PDF has no pages.")

    if not words_with_pages:
        raise PDFProcessingError(
            "No selectable text was found. This looks like a scanned or image-only PDF, so OCR is needed before PaperLens can process it."
        )

    chunks = _build_chunks(
        words_with_pages=words_with_pages,
        chunk_size_words=chunk_size_words,
        chunk_overlap_words=chunk_overlap_words,
        text_preview_chars=text_preview_chars,
    )
    if not chunks:
        raise PDFProcessingError("No text chunks could be created from this PDF.")

    return ProcessedPDF(page_count=page_count, chunks=chunks)
