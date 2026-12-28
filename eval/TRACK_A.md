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
