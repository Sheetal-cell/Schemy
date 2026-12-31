"""Benchmark the live pinned retrieval stack; never silently accept rerank fallback.

Run from repo root with backend dependencies installed and PYTHONPATH=backend.
Input JSONL: {"id":"...", "language":"en|hi|hi-Latn", "query":"...", "relevant_ids":["actual chunk id"]}.
Labels must be independently reviewed against the frozen index. No fake scores.
"""
from __future__ import annotations

import argparse
import json
import math
import platform
import statistics
import time
from pathlib import Path

from app.api.routers.retrieval import get_retriever
from app.services.hybrid_retrieval import HybridRetriever, tokenize
from app.services.retrieval_metrics import recall_at_k, reciprocal_rank
from rank_bm25 import BM25Okapi

ROOT = Path(__file__).resolve().parents[1]


def percentile(values: list[float], p: float) -> float:
    """Nearest-rank percentile (milliseconds)."""
    return sorted(values)[max(0, math.ceil(len(values) * p) - 1)]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--machine", required=True, help="Non-identifying machine/CPU/RAM description")
    parser.add_argument("--k", type=int, default=5)
    parser.add_argument("--candidate-k", type=int, default=50)
    args = parser.parse_args()
    if not 1 <= args.k <= args.candidate_k:
        parser.error("Require 1 <= k <= candidate-k")
    cases = [json.loads(line) for line in args.cases.read_text(encoding="utf-8-sig").splitlines() if line.strip()]
    if not cases:
        parser.error("No cases")
    for case in cases:
        if case.get("language") not in {"en", "hi", "hi-Latn"} or not case.get("query") or not case.get("relevant_ids"):
            parser.error("Each case needs language, query and nonempty relevant_ids")
    if {c["language"] for c in cases} != {"en", "hi", "hi-Latn"}:
        parser.error("Include English, Devanagari Hindi and Roman-Hindi cases")

    retriever = get_retriever()
    chunks = retriever.chunks
    known = {str(c["chunk_id"]) for c in chunks}
    if len({c["id"] for c in cases}) != len(cases):
        parser.error("Duplicate case IDs")
    for case in cases:
        if not set(case["relevant_ids"]) <= known:
            parser.error(f"Unknown chunk IDs in {case['id']}; label against this index")
    tokens = [tokenize(str(c.get("text", ""))) for c in chunks]
    bm25 = BM25Okapi(tokens)
    hybrid = HybridRetriever(chunks, embed=retriever.embed, vector_search=retriever.vector_search,
                             rrf_k=retriever.rrf_k, rerank_candidate_k=retriever.rerank_candidate_k)
    rows = []
    for case in cases:
        query = case["query"]
        for method in ("bm25", "vector", "hybrid", "hybrid_rerank"):
            start = time.perf_counter()
            if method == "bm25":
                qt = tokenize(query)
                scores = bm25.get_scores(qt)
                ids = [str(chunks[i]["chunk_id"]) for i in sorted(
                    (i for i, t in enumerate(tokens) if set(qt).intersection(t)),
                    key=lambda i: (-float(scores[i]), str(chunks[i]["chunk_id"]))
                )[:args.k]]
            elif method == "vector":
                vector = retriever.embed([query])[0]
                ids = [str(c["chunk_id"]) for c in retriever.vector_search(vector, args.k)]
            else:
                engine = hybrid if method == "hybrid" else retriever
                hits = engine.search(query, top_k=args.k, candidate_k=args.candidate_k)
                if method == "hybrid_rerank" and (not hits or any(h.get("rerank_rank") is None for h in hits[:min(args.k, engine.rerank_candidate_k)])):
                    raise RuntimeError("Rerank unavailable or incomplete; refusing to report fallback as reranked")
                ids = [str(h["chunk_id"]) for h in hits]
            elapsed = (time.perf_counter() - start) * 1000
            relevant = set(case["relevant_ids"])
            rows.append({"id": case["id"], "language": case["language"], "method": method,
                         "recall_at_k": recall_at_k(relevant, ids, args.k),
                         "reciprocal_rank": reciprocal_rank(relevant, ids),
                         "latency_ms": elapsed, "retrieved_ids": ids})
    summary = []
    for language in ("all", "en", "hi", "hi-Latn"):
        for method in ("bm25", "vector", "hybrid", "hybrid_rerank"):
            group = [r for r in rows if r["method"] == method and (language == "all" or r["language"] == language)]
            times = [r["latency_ms"] for r in group]
            summary.append({"language": language, "method": method, "n": len(group),
                            "recall_at_k": statistics.mean(r["recall_at_k"] for r in group),
                            "mrr_at_k": statistics.mean(r["reciprocal_rank"] for r in group),
                            "p50_ms": percentile(times, .50), "p95_ms": percentile(times, .95)})
    report = {"k": args.k, "candidate_k": args.candidate_k, "machine": args.machine,
              "platform": platform.platform(), "models": json.loads((ROOT / "configs/models.json").read_text(encoding="utf-8-sig")),
              "timing": "sequential end-to-end search, warm/cold mixed; excludes retriever initialization; nearest-rank percentiles",
              "summary": summary, "queries": rows}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

