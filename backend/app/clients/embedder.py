import os

import httpx


class EmbedderClient:
    def __init__(self) -> None:
        self.base_url = os.getenv(
            "EMBEDDER_URL",
            "http://localhost:8001",
        ).rstrip("/")
        self.api_key = os.getenv("MODEL_SERVICE_API_KEY", "")
        self.timeout = float(os.getenv("MODEL_SERVICE_TIMEOUT", "60"))

    def embed(
        self,
        texts: list[str],
        task: str = "query",
    ) -> list[list[float]]:
        response = httpx.post(
            f"{self.base_url}/embed",
            json={"texts": texts, "task": task},
            headers={"X-API-Key": self.api_key} if self.api_key else {},
            timeout=self.timeout,
        )
        response.raise_for_status()

        data = response.json()
        return data["embeddings"]


embedder = EmbedderClient()
