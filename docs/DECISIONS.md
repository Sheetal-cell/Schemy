# Architecture and model decisions

| Date | Decision | Reason / evidence | Owner |
|---|---|---|---|
| 2026-11-22 | Ollama + qwen2.5:7b as local development default | Easy local iteration; benchmark against hosted free-tier models before final selection | Team |
| 2026-11-22 | multilingual-e5-small (384 dimensions) as initial embedding placeholder | Lower local resource demand; Day 5 recall@5 comparison must confirm or replace it | Team |
| 2026-11-22 | PostgreSQL 16 + pgvector | Single store for documents, chunks, rules, traces and eval results | Team |

Record provider limits, model versions, thresholds, benchmark results and changes here.
