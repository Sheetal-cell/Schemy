"""Fail closed unless inference uses the pinned, real shared model service."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import httpx

from app.clients.embedder import embedder

_CONFIG_PATH = Path(__file__).resolve().parents[3] / "configs" / "models.json"


def expected_embedding() -> dict[str, Any]:
    return json.loads(_CONFIG_PATH.read_text(encoding="utf-8-sig"))["embedding"]


def embed_query(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    base_url = os.getenv("EMBEDDER_URL", "http://localhost:8001").rstrip("/")
    api_key = os.getenv("MODEL_SERVICE_API_KEY", "")
    headers = {"X-API-Key": api_key} if api_key else {}
    timeout = float(os.getenv("MODEL_SERVICE_TIMEOUT", "60"))
    expected = expected_embedding()

    health_response = httpx.get(f"{base_url}/health", headers=headers, timeout=timeout)
    health_response.raise_for_status()
    health = health_response.json()
    if (
        health.get("ready") is not True
        or health.get("models_loaded") is not True
        or health.get("fake_models") is not False
        or health.get("embedding_model") != expected["model_id"]
        or health.get("embedding_revision") != expected["revision"]
        or health.get("embedding_dimension") != expected["dimension"]
    ):
        raise RuntimeError("Shared embedding service is not ready with the pinned real model")

    vectors = embedder.embed(texts, task="query")
    if len(vectors) != len(texts) or any(
        len(vector) != expected["dimension"] for vector in vectors
    ):
        raise RuntimeError("Shared embedding response violates the pinned vector contract")
    return vectors
