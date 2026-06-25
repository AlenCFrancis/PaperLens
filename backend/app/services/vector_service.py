from pinecone import Pinecone, ServerlessSpec

from app.core.config import get_settings


class PineconeIndexError(Exception):
    """Raised when Pinecone cannot be prepared or written to safely."""


def _get_attr_or_key(value, key: str):
    if isinstance(value, dict):
        return value.get(key)
    return getattr(value, key, None)


class PineconeVectorService:
    def __init__(self) -> None:
        self.settings = get_settings()
        if not self.settings.PINECONE_API_KEY:
            raise PineconeIndexError("PINECONE_API_KEY is not configured.")

        self.client = Pinecone(
            api_key=self.settings.PINECONE_API_KEY,
            timeout=self.settings.PINECONE_TIMEOUT_SECONDS,
        )
        self.index_name = self.settings.PINECONE_INDEX_NAME
        self.dimension = self.settings.OLLAMA_EMBEDDING_DIMENSION

    def ensure_index(self):
        existing_names = self.client.list_indexes().names()

        if self.index_name not in existing_names:
            self.client.create_index(
                name=self.index_name,
                dimension=self.dimension,
                metric=self.settings.PINECONE_METRIC,
                spec=ServerlessSpec(
                    cloud=self.settings.PINECONE_CLOUD,
                    region=self.settings.PINECONE_REGION,
                ),
            )

        description = self.client.describe_index(self.index_name)
        actual_dimension = _get_attr_or_key(description, "dimension")
        if actual_dimension != self.dimension:
            raise PineconeIndexError(
                f"Pinecone index '{self.index_name}' has dimension {actual_dimension}, "
                f"but Ollama embedding model '{self.settings.OLLAMA_EMBED_MODEL}' returns "
                f"dimension {self.dimension}. Recreate the Pinecone index with dimension {self.dimension} "
                "for nomic-embed-text."
            )

        return self.client.Index(self.index_name)

    def upsert_vectors(self, vectors: list[dict]) -> None:
        if not vectors:
            return

        index = self.ensure_index()
        try:
            index.upsert(vectors=vectors)
        except Exception as exc:
            raise PineconeIndexError(f"Pinecone upsert failed: {exc}") from exc

    def query_by_paper(self, query_vector: list[float], user_id: str, paper_id: str, top_k: int) -> list[dict]:
        index = self.ensure_index()
        try:
            result = index.query(
                vector=query_vector,
                top_k=top_k,
                include_metadata=True,
                filter={
                    "user_id": {"$eq": user_id},
                    "paper_id": {"$eq": paper_id},
                },
            )
        except Exception as exc:
            raise PineconeIndexError(f"Pinecone retrieval failed: {exc}") from exc

        matches = result.get("matches", []) if isinstance(result, dict) else getattr(result, "matches", [])
        return [
            {
                "id": _get_attr_or_key(match, "id"),
                "score": _get_attr_or_key(match, "score") or 0,
                "metadata": _get_attr_or_key(match, "metadata") or {},
            }
            for match in matches
        ]

    def delete_user_vectors(self, user_id: str) -> None:
        index = self.ensure_index()
        try:
            index.delete(filter={"user_id": {"$eq": user_id}})
        except Exception as exc:
            raise PineconeIndexError(f"Pinecone vector cleanup failed: {exc}") from exc

    def validate_index(self) -> dict:
        existing_names = self.client.list_indexes().names()
        if self.index_name not in existing_names:
            raise PineconeIndexError(
                f"Pinecone index '{self.index_name}' does not exist. Create it with dimension {self.dimension}."
            )

        description = self.client.describe_index(self.index_name)
        actual_dimension = _get_attr_or_key(description, "dimension")
        if actual_dimension != self.dimension:
            raise PineconeIndexError(
                f"Pinecone index '{self.index_name}' has dimension {actual_dimension}, "
                f"but nomic-embed-text requires dimension {self.dimension}. "
                f"Recreate the index with dimension {self.dimension}."
            )

        return {
            "ok": True,
            "index_name": self.index_name,
            "dimension": actual_dimension,
            "metric": self.settings.PINECONE_METRIC,
        }
