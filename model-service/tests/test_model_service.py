import math

from app.main import app
from fastapi.testclient import TestClient

client = TestClient(app)


def test_health_reports_pinned_models_and_fake_mode() -> None:
    response = client.get("/health")

    assert response.status_code == 200

    data = response.json()
    assert data["status"] == "ok"
    assert data["ready"] is True
    assert data["models_loaded"] is False
    assert data["fake_models"] is True
    assert data["embedding_model"] == "intfloat/multilingual-e5-small"
    assert data["reranker_model"] == "BAAI/bge-reranker-v2-m3"
    assert data["embedding_dimension"] == 384
    assert len(data["embedding_revision"]) == 40
    assert len(data["reranker_revision"]) == 40


def test_embed_returns_normalized_384_dimensional_vectors() -> None:
    response = client.post(
        "/embed",
        json={"texts": ["scholarship eligibility"], "task": "query"},
    )

    assert response.status_code == 200

    data = response.json()
    assert data["dimension"] == 384
    assert data["fake_models"] is True
    assert len(data["embeddings"]) == 1
    assert len(data["embeddings"][0]) == 384

    norm = math.sqrt(sum(value * value for value in data["embeddings"][0]))
    assert math.isclose(norm, 1.0, rel_tol=1e-6)


def test_query_and_passage_prefixes_produce_distinct_vectors() -> None:
    query = client.post(
        "/embed",
        json={"texts": ["scholarship eligibility"], "task": "query"},
    ).json()["embeddings"][0]

    passage = client.post(
        "/embed",
        json={"texts": ["scholarship eligibility"], "task": "passage"},
    ).json()["embeddings"][0]

    assert query != passage


def test_rerank_returns_sorted_results_with_sequential_ranks() -> None:
    response = client.post(
        "/rerank",
        json={
            "query": "post matric scholarship",
            "documents": [
                {"id": "weak", "text": "General college information"},
                {
                    "id": "strong",
                    "text": "Post matric scholarship eligibility and application",
                },
            ],
        },
    )

    assert response.status_code == 200

    data = response.json()
    results = data["results"]

    assert data["fake_models"] is True
    assert [item["rank"] for item in results] == [1, 2]
    assert results[0]["id"] == "strong"
    assert results[0]["score"] >= results[1]["score"]


def test_model_endpoints_reject_invalid_api_key(monkeypatch) -> None:
    monkeypatch.setenv("MODEL_SERVICE_API_KEY", "test-secret")

    response = client.post(
        "/embed",
        json={"texts": ["test"], "task": "query"},
    )

    assert response.status_code == 401

    response = client.post(
        "/embed",
        headers={"X-API-Key": "test-secret"},
        json={"texts": ["test"], "task": "query"},
    )

    assert response.status_code == 200
