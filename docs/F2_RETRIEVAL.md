# F2 — Hybrid Retrieval

## Scope

F2 combines lexical BM25 retrieval with semantic retrieval from the shared PostgreSQL/pgvector index. The ranked lists are fused with Reciprocal Rank Fusion (RRF), then the top fused candidates are reordered by the pinned BGE cross-encoder. It does not decide scholarship eligibility; F5's deterministic rule engine remains a separate stage.

## Request

`POST /api/v1/retrieval/search`

```json
{
  "query": "What is the annual family income limit?",
  "top_k": 10,
  "candidate_k": 50
}
```

The response includes chunk text and F1 provenance: source ID, scheme, authority, source URLs, filename, page number, extraction method, and section hierarchy. It also exposes lexical/semantic ranks and scores, the fused RRF score, and cross-encoder rank/score.

## Ranking

1. Tokenize the query and indexed chunk text with Unicode-aware word boundaries (English and Hindi).
2. Retrieve BM25 candidates from the chunk corpus loaded from `schemeguide_chunks`.
3. Embed the query with the shared model service using task `query`.
4. Retrieve nearest neighbors using pgvector cosine distance.
5. Fuse each ranked list using `1 / (rrf_k + rank)`, with `rrf_k=60`.
6. Deduplicate by stable `chunk_id` and preserve canonical F1 metadata.
7. Rerank the fused candidate set with the shared `BAAI/bge-reranker-v2-m3` service; return cross-encoder rank/score while retaining original provenance and RRF diagnostics.

The query embedder and cross-encoder reranker are checked against `configs/models.json`. Fake embeddings, unloaded models, model/revision mismatches, and an empty index fail closed; F2 does not silently fall back to a local model.

## Infrastructure dependency

The shared model service, pinned model manifest, pgvector schema, snapshot tooling, and cross-encoder reranker integration are included in this integration branch. Apply `infra/migrations/001_schemeguide_chunks.sql` and restore/build a populated index before calling the endpoint. Configure `EMBEDDER_URL`, `MODEL_SERVICE_API_KEY`, and `DATABASE_URL` in the backend environment.

## Evaluation

`backend/app/services/retrieval_metrics.py` and `eval/metrics.py` provide Recall@k, reciprocal rank, and MRR. Evaluation should use a reviewed query-to-relevant-chunk gold set; metrics must not be reported as measured until that set is populated and run against the real shared index.

## Local verification

From `backend/`:

```powershell
python -m pip install -r requirements.txt
python -m pytest -q
```

The unit tests use injected embedder/vector-search functions and do not download model weights or require a running database. End-to-end verification requires the real shared model service and a populated pgvector index.
