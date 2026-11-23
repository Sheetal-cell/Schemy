"""Page-aware extraction and chunking for official scheme PDFs.

The module preserves source identity, manifest review status, and 1-based PDF
page numbers. It does not infer eligibility rules from document text.
"""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from typing import Any, Iterable

import pymupdf # PyMuPDF


def normalize_text(value: str) -> str:
    """Normalize whitespace without deleting meaningful punctuation or Hindi text."""
    value = value.replace("\u00ad", "")
    value = re.sub(r"[ \t]+", " ", value)
    value = re.sub(r"\n{3,}", "\n\n", value)
    return value.strip()


def chunk_page_text(
    text: str, *, chunk_size: int = 1200, overlap: int = 180
) -> list[str]:
    """Split one page into bounded chunks; chunks never cross page boundaries."""
    if chunk_size < 1 or overlap < 0 or overlap >= chunk_size:
        raise ValueError("Require chunk_size > overlap >= 0")

    text = normalize_text(text)
    if not text:
        return []

    paragraphs = [part.strip() for part in re.split(r"\n\s*\n", text) if part.strip()]
    chunks: list[str] = []
    current = ""

    def emit(value: str) -> None:
        value = value.strip()
        if value:
            chunks.append(value)

    for paragraph in paragraphs or [text]:
        while len(paragraph) > chunk_size:
            if current:
                emit(current)
                current = ""
            cut = paragraph.rfind(" ", 0, chunk_size + 1)
            if cut < chunk_size // 2:
                cut = chunk_size
            emit(paragraph[:cut])
            paragraph = paragraph[max(cut - overlap, 0):].lstrip()

        candidate = f"{current}\n\n{paragraph}" if current else paragraph
        if len(candidate) <= chunk_size:
            current = candidate
        else:
            emit(current)
            tail = current[-overlap:] if overlap else ""
            current = f"{tail}\n{paragraph}".strip() if tail else paragraph

    emit(current)
    return chunks


def extract_pdf_pages(pdf_path: Path) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Extract text page-by-page and return basic PDF diagnostics."""
    pages: list[dict[str, Any]] = []
    with pymupdf.open(pdf_path) as document:
        metadata = document.metadata or {}
        for page_index, page in enumerate(document):
            text = normalize_text(page.get_text("text", sort=True))
            pages.append({
                "page_number": page_index + 1,
                "text": text,
                "char_count": len(text),
                "is_text_empty": not bool(text),
            })
        info = {
            "page_count": len(document),
            "title": metadata.get("title") or None,
            "author": metadata.get("author") or None,
            "pdf_metadata_creation_date": metadata.get("creationDate") or None,
        }
    return pages, info


def build_document_records(
    source: dict[str, Any],
    pdf_path: Path,
    *,
    chunk_size: int = 1200,
    overlap: int = 180,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    pages, pdf_info = extract_pdf_pages(pdf_path)
    digest = hashlib.sha256(pdf_path.read_bytes()).hexdigest()
    records: list[dict[str, Any]] = []
    empty_pages: list[int] = []

    for page in pages:
        if page["is_text_empty"]:
            empty_pages.append(page["page_number"])
            continue
        page_chunks = chunk_page_text(
            page["text"], chunk_size=chunk_size, overlap=overlap
        )
        for chunk_index, chunk in enumerate(page_chunks, start=1):
            records.append({
                "chunk_id": f'{source["id"]}:p{page["page_number"]}:c{chunk_index}',
                "source_id": source["id"],
                "scheme_name": source["scheme_name"],
                "authority": source["authority"],
                "source_url": source.get("download_url"),
                "source_page_url": source.get("source_page"),
                "document_year_or_period": source.get("document_year_or_period"),
                "review_status": source.get("status", "review_required"),
                "filename": pdf_path.name,
                "file_sha256": digest,
                "page_number": page["page_number"],
                "chunk_index": chunk_index,
                "text": chunk,
                "char_count": len(chunk),
            })

    report = {
        "source_id": source["id"],
        "filename": pdf_path.name,
        "file_sha256": digest,
        **pdf_info,
        "pages_with_no_extractable_text": empty_pages,
        "extracted_chunk_count": len(records),
        "needs_ocr_review": bool(empty_pages),
        "review_status": source.get("status", "review_required"),
    }
    return records, report


def load_manifest(manifest_path: Path) -> list[dict[str, Any]]:
    payload = json.loads(manifest_path.read_text(encoding="utf-8"))
    documents = payload.get("documents")
    if not isinstance(documents, list):
        raise ValueError("Manifest must contain a documents array")
    return documents


def ingest_manifest(
    manifest_path: Path,
    raw_dir: Path,
    output_dir: Path,
    *,
    chunk_size: int = 1200,
    overlap: int = 180,
) -> dict[str, Any]:
    output_dir.mkdir(parents=True, exist_ok=True)
    all_records: list[dict[str, Any]] = []
    reports: list[dict[str, Any]] = []
    missing: list[str] = []

    for source in load_manifest(manifest_path):
        pdf_path = raw_dir / source["filename"]
        if not pdf_path.is_file():
            missing.append(source["filename"])
            continue
        if pdf_path.read_bytes()[:5] != b"%PDF-":
            reports.append({
                "source_id": source["id"],
                "filename": pdf_path.name,
                "error": "File is not a valid PDF signature",
                "review_status": source.get("status", "review_required"),
            })
            continue
        try:
            records, report = build_document_records(
                source, pdf_path, chunk_size=chunk_size, overlap=overlap
            )
            all_records.extend(records)
            reports.append(report)
        except Exception as exc:
            reports.append({
                "source_id": source["id"],
                "filename": pdf_path.name,
                "error": str(exc),
                "review_status": source.get("status", "review_required"),
            })

    chunks_path = output_dir / "chunks.jsonl"
    with chunks_path.open("w", encoding="utf-8", newline="\n") as handle:
        for record in all_records:
            handle.write(json.dumps(record, ensure_ascii=False) + "\n")

    report_payload = {
        "schema_version": "1.0",
        "chunk_count": len(all_records),
        "processed_document_count": sum("error" not in item for item in reports),
        "missing_files": missing,
        "documents": reports,
        "warning": (
            "Extracted text is evidence for retrieval only. It is not a verified "
            "eligibility ruleset. OCR and manual review are required for empty pages."
        ),
    }
    (output_dir / "ingestion_report.json").write_text(
        json.dumps(report_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report_payload
