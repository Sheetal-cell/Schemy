from app.services.hybrid_retrieval import HybridRetriever, tokenize


def make_chunk(chunk_id: str, text: str) -> dict:
    return {
        "chunk_id": chunk_id,
        "source_id": "csss",
        "scheme_name": "Central Sector Scheme of Scholarship",
        "authority": "Ministry of Education",
        "source_url": "https://example.gov.in/scheme",
        "source_page_url": None,
        "document_year_or_period": "2025-26",
        "review_status": "review_required",
        "filename": "guidelines.pdf",
        "page_number": 4,
        "chunk_index": 1,
        "section_index": 2,
        "section_title": "Eligibility",
        "section_path": ["Eligibility"],
        "extraction_method": "text",
        "text": text,
    }


def test_tokenize_handles_case_punctuation_and_hindi():
    assert tokenize("Income LIMIT: पात्रता 2025") == [
        "income", "limit", "पात्रता", "2025"
    ]


def test_hybrid_search_fuses_lexical_and_semantic_results():
    chunks = [
        make_chunk("a", "Annual family income must not exceed the prescribed limit."),
        make_chunk("b", "Students must satisfy academic merit requirements."),
        make_chunk("c", "Scholarship application process and required documents."),
    ]
    semantic_rows = [
        {**chunks[1], "semantic_score": 0.91},
        {**chunks[2], "semantic_score": 0.72},
    ]
    retriever = HybridRetriever(
        chunks,
        embed=lambda texts: [[0.1, 0.2, 0.3]],
        vector_search=lambda vector, limit: semantic_rows[:limit],
    )

    results = retriever.search("family income limit", top_k=3, candidate_k=3)

    assert {row["chunk_id"] for row in results} == {"a", "b", "c"}
    assert results[0]["chunk_id"] == "a"
    assert results[0]["lexical_rank"] == 1
    assert results[0]["rrf_score"] > 0
    assert results[1]["semantic_rank"] == 1


def test_semantic_duplicate_is_fused_once_and_keeps_f1_metadata():
    chunk = make_chunk("same", "Scholarship eligibility criteria.")
    retriever = HybridRetriever(
        [chunk],
        embed=lambda texts: [[0.0, 1.0]],
        vector_search=lambda vector, limit: [{**chunk, "semantic_score": 0.8}],
    )

    results = retriever.search("scholarship eligibility", top_k=5)

    assert len(results) == 1
    assert results[0]["section_path"] == ["Eligibility"]
    assert results[0]["page_number"] == 4
    assert results[0]["lexical_rank"] == 1
    assert results[0]["semantic_rank"] == 1


def test_cross_encoder_reranks_fused_candidates_and_preserves_provenance():
    chunks = [
        make_chunk("a", "Annual family income and eligibility."),
        make_chunk("b", "Scholarship eligibility and annual income."),
    ]
    captured = {}

    def rerank(query, documents):
        captured["query"] = query
        captured["ids"] = [document["id"] for document in documents]
        return [
            {"id": "b", "score": 0.95, "rank": 1},
            {"id": "a", "score": 0.25, "rank": 2},
        ]

    retriever = HybridRetriever(
        chunks,
        embed=lambda texts: [[0.1, 0.2]],
        vector_search=lambda vector, limit: [],
        rerank=rerank,
    )
    results = retriever.search("annual income", top_k=2, candidate_k=2)

    assert captured == {"query": "annual income", "ids": ["a", "b"]}
    assert [row["chunk_id"] for row in results] == ["b", "a"]
    assert results[0]["rerank_rank"] == 1
    assert results[0]["rerank_score"] == 0.95
    assert results[0]["page_number"] == 4
    assert results[0]["section_path"] == ["Eligibility"]


def test_empty_query_returns_no_results_without_embedding():
    retriever = HybridRetriever(
        [make_chunk("a", "Scholarship eligibility.")],
        embed=lambda texts: (_ for _ in ()).throw(AssertionError("must not embed")),
        vector_search=lambda vector, limit: [],
    )
    assert retriever.search("   ") == []


def test_empty_corpus_returns_no_results():
    retriever = HybridRetriever(
        [],
        embed=lambda texts: [],
        vector_search=lambda vector, limit: [],
    )
    assert retriever.search("scholarship") == []


def test_invalid_limits_are_rejected():
    retriever = HybridRetriever(
        [make_chunk("a", "Scholarship eligibility.")],
        embed=lambda texts: [[0.1]],
        vector_search=lambda vector, limit: [],
    )
    try:
        retriever.search("scholarship", top_k=0)
    except ValueError as exc:
        assert "at least 1" in str(exc)
    else:
        raise AssertionError("Expected ValueError")


def test_duplicate_chunk_ids_are_rejected():
    chunk = make_chunk("duplicate", "Scholarship eligibility.")
    try:
        HybridRetriever(
            [chunk, chunk],
            embed=lambda texts: [[0.1]],
            vector_search=lambda vector, limit: [],
        )
    except ValueError as exc:
        assert "unique" in str(exc)
    else:
        raise AssertionError("Expected ValueError")
