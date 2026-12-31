# Track A retrieval evaluation

The live benchmark is separate from the offline CI snapshot. It uses the configured PostgreSQL index and pinned real embedding and reranker services. It refuses to report a reranked run if the reranker falls back.

## Run
Install backend dependencies in a Python environment, start the database and real model service, and restore the matching index. Set DATABASE_URL, EMBEDDER_URL and MODEL_SERVICE_API_KEY in the environment as appropriate (never commit secrets). From the repository root in PowerShell:

```powershell
$env:PYTHONPATH = (Join-Path $PWD "backend")
python eval/benchmark_live_retrieval.py --cases data/eval/cases/retrieval_gold.jsonl --output eval/results/track-a.json --machine "CPU / RAM / OS"
```

The cases file must be independently labelled against the actual frozen index. Each JSONL row needs a unique id, language (en, hi, hi-Latn), query and nonempty relevant_ids (actual chunk IDs). Include all three languages and multiple schemes, including PMS-SC. Do not use the synthetic offline snapshot as measured gold labels.

The report contains recall@k, MRR@k and nearest-rank p50/p95 latency by method and language, plus per-query results and pinned model configuration. Timing excludes retriever initialization; sequential runs may mix cold and warm requests. Record hardware, corpus/index version, service deployment and cache state separately; repeat runs for reliable tail estimates. Do not compare timings across different machines as if controlled.

## Chunk ID freeze
Do not re-chunk or rebuild the shared index without coordination. Rule files reference chunk IDs. Before any corpus change, notify the rule owner, export the current index, record source and chunk IDs, and validate all rule references against the replacement index. Ingest new PDFs into a separate staging index first. OCR scanned pages (including PMS-SC) and manually verify text and page references. Obtain source review before promoting the index.

## Pending
- Collect reviewed multilingual gold queries and run the live benchmark on real models.
- Review relevance gating with the chat owner; a score alone does not establish that a passage supports a claim. Calibrate on answerable and unanswerable queries.
- Coordinate the chunk freeze with B and relevance gate with C.
- Verify the full-stack Compose workflow after the database password change from D.
- Obtain and review any new scheme PDFs before ingestion.

## Live Retrieval Benchmark — Track A

### Overall Results

Evaluated on 24 preliminary gold queries across English, Hindi,
and Romanized Hindi, using 8 scholarship topics.

| Retrieval Method | Recall@5 | MRR@5 | p50 Latency | p95 Latency |
|---|---:|---:|---:|---:|
| BM25 | 37.5% | 0.1660 | 39.5 ms | 531.4 ms |
| Vector | 37.5% | 0.1667 | 3923.5 ms | 15007.6 ms |
| Hybrid | 50.0% | 0.2243 | 2073.0 ms | 3235.1 ms |
| Hybrid + Rerank | 50.0% | 0.2556 | 41658.1 ms | 110071.1 ms |

### Key Findings

- Hybrid retrieval improves Recall@5 over both standalone methods.
- Reranking improves MRR@5 by approximately 13.9% relative to hybrid retrieval.
- Reranking does not improve Recall@5 on this evaluation set.
- Reranking introduces substantial latency on CPU-only hardware.
- Hindi retrieval remains the weakest language segment.

### Evaluation Configuration

- Machine: Intel Core i3-1115G4, 7.8GB RAM, Windows 11
- Embedding model: intfloat/multilingual-e5-small
- Reranker: BAAI/bge-reranker-v2-m3
- Device: CPU
- Retrieval top-k: 5
- Candidate pool: 50
- Reranking: top 4 candidates
- Real models enabled; fake models disabled.

### Limitations

- The gold dataset is preliminary and contains only 24 queries.
- Each query currently has one annotated relevant chunk.
- Alternative relevant chunks require independent review.
- Timing is sequential and includes mixed warm/cold search conditions.
- Results are hardware-dependent and should not be generalized
  to production workloads without further evaluation.

### Artifacts

- Gold cases: data/eval/cases/retrieval_gold.jsonl
- Benchmark report: eval/results/track-a.json
- Benchmark script: eval/benchmark_live_retrieval.py

