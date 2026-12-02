"""Build traceable citations from indexed evidence chunks."""

from __future__ import annotations

from typing import Any


class CitationService:
    @staticmethod
    def build(chunk: dict[str, Any]) -> dict[str, Any]:
        page_number = int(chunk["page_number"])
        source_id = str(chunk["source_id"])
        chunk_id = str(chunk["chunk_id"])

        source_page_url = chunk.get("source_page_url")
        source_url = chunk.get("source_url")
        section_path = chunk.get("section_path") or []

        if isinstance(section_path, str):
            import json

            section_path = json.loads(section_path)

        return {
            "chunk_id": chunk_id,
            "source_id": source_id,
            "scheme_name": chunk["scheme_name"],
            "authority": chunk["authority"],
            "filename": chunk["filename"],
            "page_number": page_number,
            "section_title": chunk.get("section_title"),
            "section_path": section_path,
            "review_status": chunk["review_status"],
            "document_year_or_period": chunk.get("document_year_or_period"),
            "source_url": source_url,
            "source_page_url": source_page_url,
            "pdf_url": f"/api/v1/documents/{source_id}/pdf",
            "page_reference": f"{chunk['filename']} — page {page_number}",
            "text": chunk["text"],
        }
