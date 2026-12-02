import json

import pytest

from app.services.citation_service import CitationService
from app.services.document_catalog import (
    DocumentCatalog,
    DocumentNotFoundError,
)


def test_catalog_lists_manifest_documents_and_resolves_pdf(tmp_path):
    raw = tmp_path / "raw"
    raw.mkdir()
    (raw / "sample.pdf").write_bytes(b"%PDF-1.4")

    manifest = tmp_path / "sources.json"
    manifest.write_text(
        json.dumps(
            {
                "documents": [
                    {
                        "id": "sample",
                        "scheme_name": "Sample Scheme",
                        "authority": "Example Authority",
                        "filename": "sample.pdf",
                        "status": "review_required",
                    }
                ]
            }
        ),
        encoding="utf-8",
    )

    catalog = DocumentCatalog(manifest, raw)

    assert catalog.get("sample")["scheme_name"] == "Sample Scheme"
    assert catalog.pdf_path("sample").name == "sample.pdf"
    assert len(catalog.list()) == 1


def test_catalog_rejects_unknown_source(tmp_path):
    manifest = tmp_path / "sources.json"
    manifest.write_text('{"documents": []}', encoding="utf-8")
    catalog = DocumentCatalog(manifest, tmp_path)

    with pytest.raises(DocumentNotFoundError):
        catalog.get("unknown")


def test_catalog_rejects_path_traversal(tmp_path):
    raw = tmp_path / "raw"
    raw.mkdir()
    outside = tmp_path / "outside.pdf"
    outside.write_bytes(b"%PDF-1.4")

    manifest = tmp_path / "sources.json"
    manifest.write_text(
        json.dumps(
            {
                "documents": [
                    {
                        "id": "unsafe",
                        "filename": "../outside.pdf",
                    }
                ]
            }
        ),
        encoding="utf-8",
    )

    catalog = DocumentCatalog(manifest, raw)

    with pytest.raises(RuntimeError):
        catalog.pdf_path("unsafe")


def test_catalog_reports_missing_pdf(tmp_path):
    raw = tmp_path / "raw"
    raw.mkdir()
    manifest = tmp_path / "sources.json"
    manifest.write_text(
        json.dumps(
            {
                "documents": [
                    {
                        "id": "missing",
                        "filename": "missing.pdf",
                    }
                ]
            }
        ),
        encoding="utf-8",
    )

    catalog = DocumentCatalog(manifest, raw)

    with pytest.raises(FileNotFoundError):
        catalog.pdf_path("missing")


def test_citation_contains_traceable_page_and_source():
    chunk = {
        "chunk_id": "sample:p2:c1",
        "source_id": "sample",
        "scheme_name": "Sample Scheme",
        "authority": "Example Authority",
        "filename": "sample.pdf",
        "page_number": 2,
        "section_title": "Eligibility",
        "section_path": ["Eligibility"],
        "review_status": "review_required",
        "document_year_or_period": "2026-27",
        "source_url": "https://example.gov/sample.pdf",
        "source_page_url": "https://example.gov/scheme",
        "text": "Evidence text.",
    }

    citation = CitationService.build(chunk)

    assert citation["page_reference"] == "sample.pdf — page 2"
    assert citation["pdf_url"] == "/api/v1/documents/sample/pdf"
    assert citation["section_title"] == "Eligibility"
    assert citation["text"] == "Evidence text."
