"""Hybrid retrieval API."""

from __future__ import annotations

from functools import lru_cache

from fastapi import APIRouter, HTTPException

from app.clients.reranker import reranker
from app.clients.shared_model_guard import embed_query
from app.repositories.chunk_repository import PostgresChunkRepository
from app.schemas.retrieval import RetrievalRequest, RetrievalResponse
from app.services.hybrid_retrieval import HybridRetriever

router = APIRouter(prefix="/retrieval", tags=["retrieval"])


@lru_cache(maxsize=1)
def get_retriever() -> HybridRetriever:
    repository = PostgresChunkRepository()
    chunks = repository.list_chunks()
    if not chunks:
        raise RuntimeError("The shared SchemeGuide chunk index is empty")
    return HybridRetriever(
        chunks,
        embed=embed_query,
        vector_search=repository.vector_search,
        rerank=reranker.rerank,
    )


@router.post("/search", response_model=RetrievalResponse)
def search(request: RetrievalRequest) -> RetrievalResponse:
    try:
        retriever = get_retriever()
        results = retriever.search(
            request.query,
            top_k=request.top_k,
            candidate_k=request.candidate_k,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Hybrid retrieval is unavailable; check the database and shared model service.",
        ) from exc
    return RetrievalResponse(query=request.query, results=results)
