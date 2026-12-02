"""Document catalogue and source PDF endpoints."""

from __future__ import annotations

from functools import lru_cache

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.repositories.chunk_repository import PostgresChunkRepository
from app.schemas.documents import DocumentDetail, DocumentSummary
from app.services.document_catalog import (
    DocumentCatalog,
    DocumentNotFoundError,
)

router = APIRouter(prefix="/documents", tags=["documents"])


@lru_cache(maxsize=1)
def get_catalog() -> DocumentCatalog:
    return DocumentCatalog()


@lru_cache(maxsize=1)
def get_repository() -> PostgresChunkRepository:
    return PostgresChunkRepository()


def _document_response(document: dict, summary: dict) -> dict:
    return {
        "source_id": document["id"],
        "scheme_name": document["scheme_name"],
        "authority": document["authority"],
        "filename": document["filename"],
        "source_url": document.get("download_url"),
        "source_page_url": document.get("source_page"),
        "document_year_or_period": document.get("document_year_or_period"),
        "review_status": document.get("status", "review_required"),
        "chunk_count": summary.get("chunk_count", 0),
        "page_count": summary.get("page_count", 0),
        "first_page": summary.get("first_page"),
        "last_page": summary.get("last_page"),
        "pdf_available": False,
        "download_url": document.get("download_url"),
        "notes": document.get("notes"),
    }


@router.get("", response_model=list[DocumentSummary])
def list_documents() -> list[dict]:
    try:
        documents = get_catalog().list()
        summaries = get_repository().list_document_summaries()
        result = []
        for document in documents:
            summary = summaries.get(document["id"], {})
            item = _document_response(document, summary)
            try:
                get_catalog().pdf_path(document["id"])
                item["pdf_available"] = True
            except FileNotFoundError:
                pass
            result.append(item)
        return result
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Document catalogue is temporarily unavailable.",
        ) from exc


@router.get("/{source_id}", response_model=DocumentDetail)
def get_document(source_id: str) -> dict:
    try:
        document = get_catalog().get(source_id)
        summary = get_repository().list_document_summaries().get(source_id, {})
        result = _document_response(document, summary)
        try:
            get_catalog().pdf_path(source_id)
            result["pdf_available"] = True
        except FileNotFoundError:
            pass
        return result
    except DocumentNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Document not found") from exc
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Document metadata is temporarily unavailable.",
        ) from exc


@router.get("/{source_id}/pdf")
def get_document_pdf(source_id: str) -> FileResponse:
    try:
        path = get_catalog().pdf_path(source_id)
    except DocumentNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Document not found") from exc
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=404,
            detail="The source PDF is not present in this deployment.",
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail="Invalid document path") from exc

    return FileResponse(
        path,
        media_type="application/pdf",
        filename=path.name,
        content_disposition_type="inline",
    )
