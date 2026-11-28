from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from app.main import app
from app.model_loader import model_loader


class _Scores:
    def tolist(self) -> list[float]:
        return [0.12, 0.94]


class _CrossEncoderStub:
    def __init__(self) -> None:
        self.pairs: list[list[str]] = []

    def predict(self, pairs, *, batch_size, show_progress_bar):
        self.pairs = pairs
        assert batch_size == 16
        assert show_progress_bar is False
        return _Scores()


def test_real_cross_encoder_scores_and_sorts_candidate_pairs(monkeypatch) -> None:
    model = _CrossEncoderStub()
    monkeypatch.setattr(model_loader, "fake_models", False)
    monkeypatch.setattr(model_loader, "reranker_model", model)

    results = model_loader.rerank(
        "annual family income limit",
        [
            {"id": "weak", "text": "General scholarship information."},
            {"id": "strong", "text": "Annual family income limit is specified."},
        ],
    )

    assert model.pairs == [
        ["annual family income limit", "General scholarship information."],
        ["annual family income limit", "Annual family income limit is specified."],
    ]
    assert results == [
        {"id": "strong", "score": 0.94, "rank": 1},
        {"id": "weak", "score": 0.12, "rank": 2},
    ]


def test_real_cross_encoder_ties_have_deterministic_id_order(monkeypatch) -> None:
    class TiedScores:
        def tolist(self) -> list[float]:
            return [0.5, 0.5]

    class TiedModel:
        def predict(self, pairs, *, batch_size, show_progress_bar):
            return TiedScores()

    monkeypatch.setattr(model_loader, "fake_models", False)
    monkeypatch.setattr(model_loader, "reranker_model", TiedModel())

    results = model_loader.rerank(
        "eligibility",
        [
            {"id": "z", "text": "Eligibility details."},
            {"id": "a", "text": "Eligibility details."},
        ],
    )

    assert [item["id"] for item in results] == ["a", "z"]
    assert [item["rank"] for item in results] == [1, 2]


def test_rerank_api_rejects_blank_query_and_duplicate_ids() -> None:
    client = TestClient(app)
    duplicate_ids = client.post(
        "/rerank",
        json={
            "query": "eligibility",
            "documents": [
                {"id": "same", "text": "First document."},
                {"id": "same", "text": "Second document."},
            ],
        },
    )
    blank_query = client.post(
        "/rerank",
        json={
            "query": "   ",
            "documents": [{"id": "one", "text": "Eligibility."}],
        },
    )

    assert duplicate_ids.status_code == 422
    assert blank_query.status_code == 422
