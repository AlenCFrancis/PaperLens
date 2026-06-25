# PaperLens

PaperLens is a full-stack research paper assistant for uploading PDFs, processing them into searchable chunks, and asking grounded questions using Retrieval-Augmented Generation. It combines Supabase for authentication, database, and storage; Pinecone for vector search; and Ollama for local embeddings and answer generation.

The project is designed as a practical AI research workspace: users can upload papers, ask paper-specific questions, generate structured summaries, view conversation history, monitor dashboard metrics, and manage local model settings.

## Features

- Supabase email/password authentication
- PDF upload with file type and size validation
- Private Supabase Storage bucket for uploaded PDFs
- PDF text extraction with PyMuPDF
- Page-aware chunking with configurable chunk size and overlap
- Ollama embeddings using `nomic-embed-text`
- Pinecone vector indexing and filtered retrieval
- Ask Paper RAG chat with citations and source chunks
- Casual greeting handling without unnecessary Pinecone queries
- Conversation history saved per user and paper
- Structured paper summaries with map-reduce summarization
- Dashboard stats from real Supabase data
- Settings page for Ollama URL, chunk controls, storage usage, and password update
- Profile page with account deletion support
- User isolation through Supabase Auth, RLS policies, and backend user filters

## Architecture

```text
React Frontend
  -> Supabase Auth
  -> FastAPI Backend
  -> Supabase Storage for PDFs
  -> PyMuPDF PDF processing
  -> Supabase PostgreSQL for metadata, chunks, history, summaries
  -> Ollama embeddings
  -> Pinecone vector index
  -> Ollama generation for answers and summaries
```

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | FastAPI, Python |
| Auth | Supabase Auth |
| Database | Supabase PostgreSQL |
| File Storage | Supabase Storage |
| PDF Processing | PyMuPDF |
| Embeddings | Ollama `nomic-embed-text` |
| LLM | Ollama `qwen2.5:1.5b` |
| Vector DB | Pinecone |

## Project Structure

```text
PaperLens/
  backend/
    app/
      core/
      routers/
      services/
    .env.example
    requirements.txt
  frontend/
    src/
      components/
      contexts/
      lib/
      pages/
    .env.example
    package.json
  supabase/
    schema.sql
  README.md
```

## Prerequisites

- Node.js and npm
- Python 3.10+
- Supabase project
- Pinecone account and API key
- Ollama installed locally or available on your local network

## Supabase Setup

1. Create a Supabase project.
2. Open `supabase/schema.sql`.
3. Copy the full SQL file.
4. Paste it into the Supabase SQL editor and run it.
5. Confirm the following tables were created:
   - `profiles`
   - `papers`
   - `paper_chunks`
   - `conversations`
   - `messages`
   - `paper_summaries`
6. Confirm the private storage bucket exists:
   - `paperlens-pdfs`

The schema enables Row Level Security and creates user-scoped policies. Backend service-role operations are still filtered by authenticated user IDs in the API layer.

## Pinecone Setup

Create a Pinecone API key and use an index configured for the Ollama embedding model.

Recommended settings:

```text
Index name: paperlens
Dimension: 768
Metric: cosine
Cloud: aws
Region: us-east-1
```

The dimension must match `nomic-embed-text`. If the Pinecone index was created with a different dimension, recreate the index and reindex papers.

## Ollama Setup

Install Ollama and pull the required models:

```powershell
ollama pull qwen2.5:1.5b
ollama pull nomic-embed-text
```

Start Ollama:

```powershell
ollama serve
```

Default local URL:

```text
http://localhost:11434
```

If Ollama runs on another local machine or Docker network, update the Ollama Base URL in the Settings page or in `backend/.env`.

## Environment Variables

Never commit real `.env` files. Commit only `.env.example` files.

### Frontend

Create `frontend/.env.local` from `frontend/.env.example`:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_BACKEND_URL=http://localhost:8000
VITE_API_BASE_URL=http://localhost:8000
```

### Backend

Create `backend/.env` from `backend/.env.example`:

```env
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_PDF_BUCKET=paperlens-pdfs
MAX_PDF_UPLOAD_MB=25

PDF_CHUNK_SIZE_WORDS=800
PDF_CHUNK_OVERLAP_WORDS=120
PDF_TEXT_PREVIEW_CHARS=1200

LLM_PROVIDER=ollama
EMBEDDING_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_CHAT_MODEL=qwen2.5:1.5b
OLLAMA_EMBED_MODEL=nomic-embed-text
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
OLLAMA_EMBEDDING_DIMENSION=768
OLLAMA_GENERATION_TIMEOUT_SECONDS=120
OLLAMA_GENERATION_MAX_RETRIES=1
SUMMARY_CHUNKS_PER_GROUP=5
SUMMARY_MAX_GROUP_CHARS=6000

PINECONE_API_KEY=
PINECONE_INDEX_NAME=paperlens
PINECONE_CLOUD=aws
PINECONE_REGION=us-east-1
PINECONE_METRIC=cosine
PINECONE_TIMEOUT_SECONDS=30

RAG_TOP_K=5
RAG_MIN_SCORE=0.0
```

Security notes:

- `SUPABASE_SERVICE_ROLE_KEY` must stay backend-only.
- `PINECONE_API_KEY` must stay backend-only.
- The frontend should only use the Supabase URL, anon key, and backend URL.
- Real `.env` files are ignored by `.gitignore`.

## Run Locally

Start Ollama first:

```powershell
ollama serve
```

Install and run the backend:

```powershell
cd backend
py -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
py -m uvicorn app.main:app --reload
```

Backend health check:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```

Install and run the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL, usually:

```text
http://localhost:5173
```

## Full Application Test

1. Start Ollama.
2. Start the FastAPI backend.
3. Start the React frontend.
4. Sign up or log in.
5. Upload a text-based PDF.
6. Wait for upload, processing, chunking, embedding, and indexing.
7. Open Ask Paper.
8. Select an indexed paper.
9. Ask a paper-related question.
10. Confirm the answer is grounded in retrieved chunks and includes sources.
11. Ask a greeting such as `hello` and confirm it responds casually without paper retrieval.
12. Generate a summary from Ask Paper.
13. Open History and confirm conversations are saved.
14. Open Dashboard and confirm real stats are displayed.
15. Open Settings and confirm Ollama and Pinecone checks are healthy.

## How RAG Works

1. A PDF is uploaded to Supabase Storage.
2. The backend extracts text page by page using PyMuPDF.
3. Extracted text is split into overlapping chunks.
4. Each chunk is embedded with Ollama `nomic-embed-text`.
5. Chunk vectors are stored in Pinecone with metadata:
   - `user_id`
   - `paper_id`
   - `chunk_index`
   - `page_start`
   - `page_end`
   - `text_preview`
6. A user question is embedded with the same Ollama embedding model.
7. Pinecone retrieves matching chunks filtered by `user_id` and `paper_id`.
8. Retrieved context is sent to Ollama `qwen2.5:1.5b`.
9. The answer and citations are returned to the frontend and saved in history.

## GitHub Upload Notes

Before committing, verify ignored files are not staged:

```powershell
git status
```

Do not commit:

```text
backend/.env
frontend/.env.local
backend/runtime_settings.json
frontend/node_modules
frontend/dist
```

Commit:

```text
backend/.env.example
frontend/.env.example
supabase/schema.sql
```

## Known Limitations

- Scanned or image-only PDFs require OCR, which is not implemented.
- Local CPU inference can be slow on low-memory laptops.
- Small local models may produce less detailed answers than larger hosted models.
- Changing embedding models requires recreating the Pinecone index and reindexing papers.
- Summary quality depends on extracted chunk previews.

## License

No license has been selected yet. Add a license before publishing if you want others to reuse or modify the project.
