from fastapi.testclient import TestClient

from app.api.routers import retrieval
from app.main import app


def _chunk() -> dict:
    return {
        "chunk_id": "csss:p4:c1",
        "source_id": "csss",
        "scheme_name": "Central Sector Scheme of Scholarship",
        "authority": "Ministry of Education",
        "source_url": "https://example.gov.in/csss",
        "source_page_url": None,
        "document_year_or_period": "2025-26",
        "review_status": "review_required",
        "filename": "csss.pdf",
        "page_number": 4,
        "chunk_index": 1,
        "section_index": 2,
        "section_title": "Eligibility",
        "section_path": ["Eligibility"],
        "extraction_method": "text",
        "text": "Annual family income must not exceed the notified limit.",
        "lexical_rank": 1,
        "lexical_score": 2.1,
        "semantic_rank": 2,
        "semantic_score": 0.82,
        "rrf_score": 0.032,
        "rerank_rank": 1,
        "rerank_score": 0.95,
    }


class _StubRetriever:
    def search(self, query: str, *, top_k: int, candidate_k: int) -> list[dict]:
        assert query == "CSSS income eligibility"
        assert top_k == 5
        assert candidate_k == 20
        return [_chunk()]


def test_search_returns_ranked_chunks_and_provenance(monkeypatch) -> None:
    monkeypatch.setattr(retrieval, "get_retriever", lambda: _StubRetriever())
    client = TestClient(app)

    response = client.post(
        "/api/v1/retrieval/search",
        json={"query": "CSSS income eligibility", "top_k": 5, "candidate_k": 20},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["retrieval_method"] == "bm25+pgvector+rrf+rerank"
    assert payload["results"][0]["chunk_id"] == "csss:p4:c1"
    assert payload["results"][0]["page_number"] == 4
    assert payload["results"][0]["section_path"] == ["Eligibility"]


def test_search_rejects_invalid_request() -> None:
    client = TestClient(app)

    response = client.post(
        "/api/v1/retrieval/search",
        json={"query": "", "top_k": 0, "candidate_k": 20},
    )

    assert response.status_code == 422


def test_search_fails_closed_when_retrieval_is_unavailable(monkeypatch) -> None:
    def unavailable():
        raise RuntimeError("database or model service unavailable")

    monkeypatch.setattr(retrieval, "get_retriever", unavailable)
    client = TestClient(app)

    response = client.post(
        "/api/v1/retrieval/search",
        json={"query": "CSSS income eligibility"},
    )

    assert response.status_code == 503
    assert response.json()["detail"].startswith("Hybrid retrieval is unavailable")
