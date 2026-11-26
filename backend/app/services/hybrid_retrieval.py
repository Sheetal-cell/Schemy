"""BM25 + pgvector retrieval combined with Reciprocal Rank Fusion."""
from __future__ import annotations

import unicodedata
from collections.abc import Callable, Sequence
from typing import Any

from rank_bm25 import BM25Okapi


def tokenize(text: str) -> list[str]:
    """Split Unicode words while preserving attached combining marks.

    Regex word classes can omit Unicode combining marks, splitting Hindi
    vowel signs from their base letters. Unicode categories preserve them.
    """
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
        rrf_k: int = 60,
    ) -> None:
        if rrf_k < 1:
            raise ValueError("rrf_k must be at least 1")
        self.chunks = [dict(chunk) for chunk in chunks]
        self.embed = embed
        self.vector_search = vector_search
        self.rrf_k = rrf_k
        self._by_id = {str(chunk["chunk_id"]): chunk for chunk in self.chunks}
        if len(self._by_id) != len(self.chunks):
            raise ValueError("Chunk IDs must be unique")
        tokenized = [tokenize(str(chunk.get("text", ""))) for chunk in self.chunks]
        self._bm25 = BM25Okapi(tokenized) if tokenized and any(tokenized) else None

    def search(
        self, query: str, *, top_k: int = 10, candidate_k: int = 50
    ) -> list[dict[str, Any]]:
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

        vectors = self.embed([query])
        if len(vectors) != 1:
            raise RuntimeError("Embedder must return exactly one query vector")
        semantic = self.vector_search(vectors[0], candidate_k)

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
        return ranked[:top_k]
