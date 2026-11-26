"""Authenticated client for the pinned shared cross-encoder reranker."""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import httpx


class RerankerClient:
    def __init__(self) -> None:
        self.base_url = os.getenv("EMBEDDER_URL", "http://localhost:8001").rstrip("/")
        self.api_key = os.getenv("MODEL_SERVICE_API_KEY", "")
        self.timeout = float(os.getenv("MODEL_SERVICE_TIMEOUT", "60"))
        self.config_path = Path(__file__).resolve().parents[3] / "configs" / "models.json"

    def rerank(
        self,
        query: str,
        documents: list[dict[str, str]],
    ) -> list[dict[str, Any]]:
        config = json.loads(self.config_path.read_text(encoding="utf-8-sig"))
        expected = config["reranker"]
        headers = {"X-API-Key": self.api_key} if self.api_key else {}
        with httpx.Client(base_url=self.base_url, headers=headers, timeout=self.timeout) as client:
            health_response = client.get("/health")
            health_response.raise_for_status()
            health = health_response.json()
            if (
                health.get("ready") is not True
                or health.get("models_loaded") is not True
                or health.get("fake_models") is not False
                or health.get("reranker_model") != expected["model_id"]
                or health.get("reranker_revision") != expected["revision"]
            ):
                raise RuntimeError(
                    "Shared reranker is not ready with the pinned real model"
                )

            response = client.post(
                "/rerank",
                json={"query": query, "documents": documents},
            )
            response.raise_for_status()
            payload = response.json()

        if (
            payload.get("fake_models") is not False
            or payload.get("model_id") != expected["model_id"]
            or payload.get("model_revision") != expected["revision"]
        ):
            raise RuntimeError("Reranker response does not match pinned real model")

        results = payload.get("results")
        expected_ids = {str(document["id"]) for document in documents}
        returned_ids = {str(item["id"]) for item in results or []}
        if (
            not isinstance(results, list)
            or len(results) != len(documents)
            or returned_ids != expected_ids
        ):
            raise RuntimeError(
                "Reranker response does not contain every candidate exactly once"
            )
        return results


reranker = RerankerClient()
