from __future__ import annotations

from typing import Any

import pytest

from app.clients.reranker import RerankerClient


HEALTH = {
    "ready": True,
    "models_loaded": True,
    "fake_models": False,
    "reranker_model": "BAAI/bge-reranker-v2-m3",
    "reranker_revision": "953dc6f6f85a1b2dbfca4c34a2796e7dde08d41e",
}
RESULTS = [
    {"id": "b", "score": 0.91, "rank": 1},
    {"id": "a", "score": 0.23, "rank": 2},
]


class _Response:
    def __init__(self, payload: dict[str, Any]) -> None:
        self.payload = payload

    def raise_for_status(self) -> None:
        return None

    def json(self) -> dict[str, Any]:
        return self.payload


class _Client:
    def __init__(self, *, base_url: str, headers: dict, timeout: float) -> None:
        self.base_url = base_url
        self.headers = headers
        self.timeout = timeout
        self.posted: dict[str, Any] | None = None

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return None

    def get(self, path: str) -> _Response:
        assert path == "/health"
        return _Response(HEALTH)

    def post(self, path: str, *, json: dict[str, Any]) -> _Response:
        assert path == "/rerank"
        self.posted = json
        return _Response(
            {
                "results": RESULTS,
                "model_id": HEALTH["reranker_model"],
                "model_revision": HEALTH["reranker_revision"],
                "fake_models": False,
            }
        )


def test_reranker_client_uses_authenticated_pinned_real_service(monkeypatch) -> None:
    captured: dict[str, Any] = {}

    def client_factory(**kwargs):
        client = _Client(**kwargs)
        captured["client"] = client
        return client

    monkeypatch.setattr("app.clients.reranker.httpx.Client", client_factory)
    monkeypatch.setenv("EMBEDDER_URL", "https://models.example.test/")
    monkeypatch.setenv("MODEL_SERVICE_API_KEY", "test-secret")
    monkeypatch.setenv("MODEL_SERVICE_TIMEOUT", "45")

    documents = [
        {"id": "a", "text": "Family income eligibility."},
        {"id": "b", "text": "Annual income threshold."},
    ]
    results = RerankerClient().rerank("income limit", documents)

    client = captured["client"]
    assert client.base_url == "https://models.example.test"
    assert client.headers == {"X-API-Key": "test-secret"}
    assert client.timeout == 45
    assert client.posted == {"query": "income limit", "documents": documents}
    assert results == RESULTS


def test_reranker_client_fails_closed_when_real_model_is_not_ready(monkeypatch) -> None:
    class NotReadyClient(_Client):
        def get(self, path: str) -> _Response:
            return _Response({**HEALTH, "ready": False})

    monkeypatch.setattr(
        "app.clients.reranker.httpx.Client",
        lambda **kwargs: NotReadyClient(**kwargs),
    )

    with pytest.raises(RuntimeError, match="not ready"):
        RerankerClient().rerank("income limit", [{"id": "a", "text": "income"}])


def test_reranker_client_rejects_fake_or_wrong_model_response(monkeypatch) -> None:
    class WrongModelClient(_Client):
        def post(self, path: str, *, json: dict[str, Any]) -> _Response:
            return _Response(
                {
                    "results": RESULTS,
                    "model_id": "wrong/model",
                    "model_revision": "wrong",
                    "fake_models": True,
                }
            )

    monkeypatch.setattr(
        "app.clients.reranker.httpx.Client",
        lambda **kwargs: WrongModelClient(**kwargs),
    )

    with pytest.raises(RuntimeError, match="pinned real model"):
        RerankerClient().rerank("income limit", [{"id": "a", "text": "income"}])


def test_reranker_client_rejects_incomplete_candidate_results(monkeypatch) -> None:
    class IncompleteClient(_Client):
        def post(self, path: str, *, json: dict[str, Any]) -> _Response:
            return _Response(
                {
                    "results": [RESULTS[0]],
                    "model_id": HEALTH["reranker_model"],
                    "model_revision": HEALTH["reranker_revision"],
                    "fake_models": False,
                }
            )

    monkeypatch.setattr(
        "app.clients.reranker.httpx.Client",
        lambda **kwargs: IncompleteClient(**kwargs),
    )

    with pytest.raises(RuntimeError, match="every candidate exactly once"):
        RerankerClient().rerank(
            "income limit",
            [{"id": "a", "text": "income"}, {"id": "b", "text": "threshold"}],
        )
