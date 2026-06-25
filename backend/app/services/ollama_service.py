import time

import httpx

from app.core.config import get_settings
from app.services.runtime_settings import get_runtime_settings


class OllamaError(Exception):
    """Raised when Ollama cannot complete a local model request."""


def _friendly_ollama_error(exc: httpx.HTTPError | None = None, response: httpx.Response | None = None, model: str | None = None) -> str:
    if exc is not None:
        return "Ollama is not running. Start it with: ollama serve"

    if response is not None and response.status_code == 404:
        if model == get_settings().OLLAMA_EMBED_MODEL or model == get_settings().OLLAMA_EMBEDDING_MODEL:
            return "Embedding model not found. Pull it using: ollama pull nomic-embed-text"
        return "Ollama model not found. Pull it using: ollama pull qwen2.5:1.5b"

    if response is not None:
        body = response.text.lower()
        if "not found" in body or "pull" in body:
            if model == get_settings().OLLAMA_EMBED_MODEL or model == get_settings().OLLAMA_EMBEDDING_MODEL:
                return "Embedding model not found. Pull it using: ollama pull nomic-embed-text"
            return "Ollama model not found. Pull it using: ollama pull qwen2.5:1.5b"
        return f"Ollama request failed: {response.text}"

    return "Ollama request failed."


class OllamaGenerationService:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.base_url = get_runtime_settings()["ollama_base_url"].rstrip("/")
        self.model = self.settings.OLLAMA_CHAT_MODEL

    def generate(self, prompt: str, system: str | None = None) -> str:
        clean_prompt = prompt.strip()
        if not clean_prompt:
            raise OllamaError("Prompt cannot be empty.")

        payload = {
            "model": self.model,
            "prompt": clean_prompt,
            "stream": False,
        }
        if system:
            payload["system"] = system

        last_error = "Ollama generation failed."
        for attempt in range(self.settings.OLLAMA_GENERATION_MAX_RETRIES + 1):
            try:
                response = httpx.post(
                    f"{self.base_url}/api/generate",
                    json=payload,
                    timeout=self.settings.OLLAMA_GENERATION_TIMEOUT_SECONDS,
                )
            except httpx.HTTPError as exc:
                last_error = _friendly_ollama_error(exc=exc, model=self.model)
                response = None

            if response is not None and response.status_code < 400:
                text = response.json().get("response", "").strip()
                if not text:
                    raise OllamaError("Ollama returned an empty response.")
                return text

            if response is not None:
                last_error = _friendly_ollama_error(response=response, model=self.model)

            if attempt < self.settings.OLLAMA_GENERATION_MAX_RETRIES:
                time.sleep(min(2**attempt, 8))

        raise OllamaError(last_error)


class OllamaEmbeddingService:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.base_url = get_runtime_settings()["ollama_base_url"].rstrip("/")
        self.model = self.settings.OLLAMA_EMBED_MODEL or self.settings.OLLAMA_EMBEDDING_MODEL
        self.dimension = self.settings.OLLAMA_EMBEDDING_DIMENSION

    def embed_text(self, text: str, task_type: str | None = None) -> list[float]:
        clean_text = text.strip()
        if not clean_text:
            raise OllamaError("Cannot embed empty text.")

        payload = {
            "model": self.model,
            "prompt": clean_text,
        }

        try:
            response = httpx.post(
                f"{self.base_url}/api/embeddings",
                json=payload,
                timeout=self.settings.OLLAMA_GENERATION_TIMEOUT_SECONDS,
            )
        except httpx.HTTPError as exc:
            raise OllamaError(_friendly_ollama_error(exc=exc, model=self.model)) from exc

        if response.status_code >= 400:
            raise OllamaError(_friendly_ollama_error(response=response, model=self.model))

        embedding = response.json().get("embedding")
        if not embedding:
            raise OllamaError("Ollama returned an empty embedding.")
        if len(embedding) != self.dimension:
            raise OllamaError(
                f"Ollama returned dimension {len(embedding)}, but backend expects {self.dimension}. "
                "Your Pinecone index and embedding model dimensions must match."
            )
        return embedding


def generate_embedding(text: str) -> list[float]:
    return OllamaEmbeddingService().embed_text(text)


def generate_answer(question: str, context: str) -> str:
    system = (
        "You are PaperLens, a careful research assistant. Answer only using the provided paper context. "
        "If the context is insufficient, reply exactly: "
        "\"The uploaded paper does not contain enough information to answer this.\""
    )
    prompt = (
        f"Question:\n{question}\n\n"
        f"Paper context:\n{context}\n\n"
        "Answer with a concise grounded response."
    )
    return OllamaGenerationService().generate(prompt, system=system)


def generate_summary(context: str) -> str:
    system = (
        "You are PaperLens, a careful academic summarizer. Use only the provided paper context. "
        "Do not invent claims, methods, findings, limitations, or terms."
    )
    return OllamaGenerationService().generate(context, system=system)


def validate_ollama() -> dict:
    settings = get_settings()
    runtime = get_runtime_settings()
    base_url = runtime["ollama_base_url"].rstrip("/")
    required_models = [settings.OLLAMA_CHAT_MODEL, settings.OLLAMA_EMBED_MODEL]

    try:
        response = httpx.get(f"{base_url}/api/tags", timeout=10)
    except httpx.HTTPError as exc:
        raise OllamaError("Ollama is not running. Start it with: ollama serve.") from exc

    if response.status_code >= 400:
        raise OllamaError(_friendly_ollama_error(response=response))

    installed = [
        model.get("name", "")
        for model in response.json().get("models", [])
        if model.get("name")
    ]
    missing = [
        model
        for model in required_models
        if model not in installed and f"{model}:latest" not in installed and not any(name.startswith(f"{model}:") for name in installed)
    ]
    if missing:
        raise OllamaError("Required Ollama model not found. Pull the model first.")

    return {
        "ok": True,
        "base_url": runtime["ollama_base_url"],
        "chat_model": settings.OLLAMA_CHAT_MODEL,
        "embed_model": settings.OLLAMA_EMBED_MODEL,
        "installed_models": installed,
    }
