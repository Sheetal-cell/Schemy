"""BM25 + pgvector retrieval combined with RRF and cross-encoder reranking."""

from __future__ import annotations

import logging
import unicodedata
from collections.abc import Callable, Sequence
from typing import Any

from rank_bm25 import BM25Okapi

logger = logging.getLogger(__name__)


def tokenize(text: str) -> list[str]:
    """Split Unicode words while preserving attached combining marks."""
    tokens: list[str] = []
    current: list[str] = []

    for character in text.casefold():
        category = unicodedata.category(character)
        if category[0] in {"L", "N"} or (category[0] == "M" and current):
            current.append(character)
        elif current:
            tokens.append("".join(current))
            current = []

    if current:
        tokens.append("".join(current))

    return tokens


class HybridRetriever:
    def __init__(
        self,
        chunks: Sequence[dict[str, Any]],
        *,
        embed: Callable[[list[str]], list[list[float]]],
        vector_search: Callable[[list[float], int], list[dict[str, Any]]],
        rerank: Callable[[str, list[dict[str, str]]], list[dict[str, Any]]] | None = None,
        rrf_k: int = 60,
        rerank_candidate_k: int = 12,
    ) -> None:
        if rrf_k < 1:
            raise ValueError("rrf_k must be at least 1")
        if rerank_candidate_k < 1:
            raise ValueError("rerank_candidate_k must be at least 1")
        self.chunks = [dict(chunk) for chunk in chunks]
        self.embed = embed
        self.vector_search = vector_search
        self.rerank = rerank
        self.rrf_k = rrf_k
        self.rerank_candidate_k = rerank_candidate_k
        self._by_id = {str(chunk["chunk_id"]): chunk for chunk in self.chunks}
        if len(self._by_id) != len(self.chunks):
            raise ValueError("Chunk IDs must be unique")
        tokenized = [tokenize(str(chunk.get("text", ""))) for chunk in self.chunks]
        self._bm25 = BM25Okapi(tokenized) if tokenized and any(tokenized) else None

    def search(self, query: str, *, top_k: int = 10, candidate_k: int = 50) -> list[dict[str, Any]]:
        query = query.strip()
        if not query:
            return []
        if top_k < 1 or candidate_k < 1:
            raise ValueError("top_k and candidate_k must be at least 1")
        if not self.chunks:
            return []

        query_tokens = tokenize(query)
        lexical: list[dict[str, Any]] = []
        lexical_scores: dict[str, float] = {}
        if self._bm25 is not None and query_tokens:
            scores = self._bm25.get_scores(query_tokens)
            query_token_set = set(query_tokens)
            matching_indices = [
                index
                for index, chunk in enumerate(self.chunks)
                if query_token_set.intersection(tokenize(str(chunk.get("text", ""))))
            ]
            ranked_indices = sorted(
                matching_indices,
                key=lambda index: (-float(scores[index]), str(self.chunks[index]["chunk_id"])),
            )[:candidate_k]
            lexical = [self.chunks[index] for index in ranked_indices]
            lexical_scores = {
                str(self.chunks[index]["chunk_id"]): float(scores[index])
                for index in ranked_indices
            }

        logger.warning("HYBRID 1: BM25 completed; lexical=%s", len(lexical))
        logger.warning("HYBRID 2: embedding started")
        vectors = self.embed([query])
        logger.warning("HYBRID 3: embedding completed")
        if len(vectors) != 1:
            raise RuntimeError("Embedder must return exactly one query vector")
        logger.warning("HYBRID 4: vector search started")
        semantic = self.vector_search(vectors[0], candidate_k)
        logger.warning("HYBRID 5: vector search completed; semantic=%s", len(semantic))

        fused: dict[str, dict[str, Any]] = {}
        for rank, chunk in enumerate(lexical, start=1):
            chunk_id = str(chunk["chunk_id"])
            item = fused.setdefault(chunk_id, dict(chunk))
            item["lexical_rank"] = rank
            item["lexical_score"] = lexical_scores.get(chunk_id, 0.0)
            item["rrf_score"] = item.get("rrf_score", 0.0) + 1.0 / (self.rrf_k + rank)

        for rank, chunk in enumerate(semantic, start=1):
            chunk_id = str(chunk["chunk_id"])
            if chunk_id not in self._by_id:
                continue
            item = fused.setdefault(chunk_id, dict(self._by_id[chunk_id]))
            item["semantic_rank"] = rank
            item["semantic_score"] = float(chunk.get("semantic_score", 0.0))
            item["rrf_score"] = item.get("rrf_score", 0.0) + 1.0 / (self.rrf_k + rank)

        ranked = sorted(
            fused.values(),
            key=lambda item: (-float(item["rrf_score"]), str(item["chunk_id"])),
        )
        candidates = ranked[:candidate_k]
        if self.rerank is None or not candidates:
            return candidates[:top_k]

        # Rerank only the leading RRF candidates. Keep the complete fused
        # list so a reranker timeout can fall back to the original ranking.
        rerank_candidates = candidates[
            : min(len(candidates), self.rerank_candidate_k)
        ]
        rerank_input = [
            {"id": str(item["chunk_id"]), "text": str(item.get("text", ""))}
            for item in rerank_candidates
        ]
        logger.warning("HYBRID 6: reranking started; candidates=%s", len(rerank_input))
        try:
            reranked = self.rerank(query, rerank_input)
            logger.warning("HYBRID 7: reranking completed; results=%s", len(reranked))
        except Exception:
            logger.exception(
                "Reranking failed; returning BM25 + vector RRF results without reranking"
            )
            return candidates[:top_k]

        scores_by_id = {
            str(item["id"]): (int(item["rank"]), float(item["score"])) for item in reranked
        }
        for item in candidates:
            rerank_data = scores_by_id.get(str(item["chunk_id"]))
            if rerank_data is not None:
                item["rerank_rank"], item["rerank_score"] = rerank_data
        candidates.sort(
            key=lambda item: (
                int(item.get("rerank_rank", candidate_k + 1)),
                -float(item["rrf_score"]),
                str(item["chunk_id"]),
            )
        )
        return candidates[:top_k]
