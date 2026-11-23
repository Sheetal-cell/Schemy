import os
from typing import Any

import httpx


class RerankerClient:
    def __init__(self) -> None:
        self.base_url = os.getenv(
            "EMBEDDER_URL",
            "http://localhost:8001",
        ).rstrip("/")
        self.api_key = os.getenv("MODEL_SERVICE_API_KEY", "")
        self.timeout = float(os.getenv("MODEL_SERVICE_TIMEOUT", "60"))

    def rerank(
        self,
        query: str,
        documents: list[dict[str, str]],
    ) -> list[dict[str, Any]]:
        response = httpx.post(
            f"{self.base_url}/rerank",
            json={"query": query, "documents": documents},
            headers={"X-API-Key": self.api_key} if self.api_key else {},
            timeout=self.timeout,
        )
        response.raise_for_status()

        return response.json()["results"]


reranker = RerankerClient()
