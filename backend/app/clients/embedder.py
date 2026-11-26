"""HTTP client for the repository's pinned shared embedding service."""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import httpx


class EmbedderClient:
    def __init__(self) -> None:
        self.base_url = os.getenv("EMBEDDER_URL", "http://localhost:8001").rstrip("/")
        self.api_key = os.getenv("MODEL_SERVICE_API_KEY", "")
        self.timeout = float(os.getenv("MODEL_SERVICE_TIMEOUT", "60"))
        config_path = Path(__file__).resolve().parents[3] / "configs" / "models.json"
        self.model_config: dict[str, Any] = json.loads(
            config_path.read_text(encoding="utf-8-sig")
        )["embedding"]

    def embed(self, texts: list[str], task: str = "query") -> list[list[float]]:
        if not texts:
            return []
        headers = {"X-API-Key": self.api_key} if self.api_key else {}
        with httpx.Client(base_url=self.base_url, headers=headers, timeout=self.timeout) as client:
            health_response = client.get("/health")
            health_response.raise_for_status()
            health = health_response.json()
            expected = self.model_config
            if (
                health.get("ready") is not True
                or health.get("models_loaded") is not True
                or health.get("fake_models") is not False
                or health.get("embedding_model") != expected["model_id"]
                or health.get("embedding_revision") != expected["revision"]
                or health.get("embedding_dimension") != expected["dimension"]
            ):
                raise RuntimeError("Shared embedding service is not ready with the pinned real model")

            response = client.post("/embed", json={"texts": texts, "task": task})
            response.raise_for_status()
            payload = response.json()

        vectors = payload.get("embeddings", [])
        if (
            payload.get("fake_models") is not False
            or payload.get("model_id") != expected["model_id"]
            or payload.get("model_revision") != expected["revision"]
            or payload.get("dimension") != expected["dimension"]
            or len(vectors) != len(texts)
            or any(len(vector) != expected["dimension"] for vector in vectors)
        ):
            raise RuntimeError("Embedding response does not match the pinned model contract")
        return vectors


embedder = EmbedderClient()
