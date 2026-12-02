"""Evidence citation endpoint."""

from __future__ import annotations

from functools import lru_cache

from fastapi import APIRouter, HTTPException

from app.repositories.chunk_repository import PostgresChunkRepository
from app.schemas.documents import CitationResponse
from app.services.citation_service import CitationService

router = APIRouter(prefix="/citations", tags=["citations"])


@lru_cache(maxsize=1)
def get_repository() -> PostgresChunkRepository:
    return PostgresChunkRepository()


@router.get("/{chunk_id}", response_model=CitationResponse)
def get_citation(chunk_id: str) -> dict:
    try:
        chunk = get_repository().get_chunk(chunk_id)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Citation lookup is temporarily unavailable.",
        ) from exc

    if chunk is None:
        raise HTTPException(status_code=404, detail="Evidence chunk not found")

    try:
        return CitationService.build(chunk)
    except (KeyError, TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=500,
            detail="The stored evidence has incomplete citation metadata.",
        ) from exc
