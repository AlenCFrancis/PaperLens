from pydantic_settings import BaseSettings
from functools import lru_cache

class Settings(BaseSettings):
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_PDF_BUCKET: str = "paperlens-pdfs"
    MAX_PDF_UPLOAD_MB: int = 25
    PDF_CHUNK_SIZE_WORDS: int = 800
    PDF_CHUNK_OVERLAP_WORDS: int = 120
    PDF_TEXT_PREVIEW_CHARS: int = 1200
    LLM_PROVIDER: str = "ollama"
    EMBEDDING_PROVIDER: str = "ollama"
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_CHAT_MODEL: str = "qwen2.5:1.5b"
    OLLAMA_EMBED_MODEL: str = "nomic-embed-text"
    OLLAMA_EMBEDDING_MODEL: str = "nomic-embed-text"
    OLLAMA_EMBEDDING_DIMENSION: int = 768
    OLLAMA_GENERATION_TIMEOUT_SECONDS: int = 120
    OLLAMA_GENERATION_MAX_RETRIES: int = 1
    SUMMARY_CHUNKS_PER_GROUP: int = 5
    SUMMARY_MAX_GROUP_CHARS: int = 6000
    PINECONE_API_KEY: str = ""
    PINECONE_INDEX_NAME: str = "paperlens"
    PINECONE_CLOUD: str = "aws"
    PINECONE_REGION: str = "us-east-1"
    PINECONE_METRIC: str = "cosine"
    PINECONE_TIMEOUT_SECONDS: float = 30.0
    RAG_TOP_K: int = 5
    RAG_MIN_SCORE: float = 0.0

    class Config:
        env_file = ".env"
        extra = "ignore"

@lru_cache()
def get_settings():
    return Settings()
