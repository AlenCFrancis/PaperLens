# PaperLens Backend

This is the FastAPI backend for PaperLens.

## Setup

1. Create a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate # On Windows use: venv\Scripts\activate
   ```

2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Set up environment variables:
   Copy `.env.example` to `.env` and fill in Supabase, Pinecone, and Ollama values. Keep the Supabase service role key and Pinecone key backend-only.

## Run

Start the backend server using uvicorn:
```bash
python -m uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`.
You can test the health endpoint at `http://localhost:8000/health`.
