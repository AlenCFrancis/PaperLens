from app.services.ollama_service import OllamaEmbeddingService


def get_embedding_service():
    return OllamaEmbeddingService()
