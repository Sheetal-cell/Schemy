"""Hybrid retrieval API."""

from __future__ import annotations

import logging
from functools import lru_cache

from fastapi import APIRouter, HTTPException

from app.clients.reranker import reranker
from app.clients.shared_model_guard import embed_query
from app.repositories.chunk_repository import PostgresChunkRepository
from app.schemas.retrieval import RetrievalRequest, RetrievalResponse
from app.services.hybrid_retrieval import HybridRetriever

logger = logging.getLogger(__name__)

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
        rerank_candidate_k=4,
    )


@router.post("/search", response_model=RetrievalResponse)
def search(request: RetrievalRequest) -> RetrievalResponse:
    try:
        logger.warning("RETRIEVAL STAGE 1: request received")
        logger.warning("RETRIEVAL STAGE 2: initializing retriever")
        retriever = get_retriever()
        logger.warning("RETRIEVAL STAGE 3: retriever initialized")
        logger.warning("RETRIEVAL STAGE 4: starting hybrid search")
        results = retriever.search(
            request.query,
            top_k=request.top_k,
            candidate_k=request.candidate_k,
        )
        logger.warning("RETRIEVAL STAGE 5: hybrid search completed")
    except Exception as exc:
        logger.exception("Hybrid retrieval failed: %s", exc)
        raise HTTPException(
            status_code=503,
            detail=f"Hybrid retrieval is unavailable: {type(exc).__name__}: {exc}",
        ) from exc
    reranking_succeeded = bool(results) and all(
        item.get("rerank_rank") is not None for item in results
    )
    retrieval_method = (
        "bm25+pgvector+rrf+rerank"
        if reranking_succeeded
        else "bm25+pgvector+rrf"
    )
    return RetrievalResponse(
        query=request.query,
        results=results,
        retrieval_method=retrieval_method,
    )
