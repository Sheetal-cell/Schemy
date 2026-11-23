from pathlib import Path

import fitz

from app.services.document_ingestion import (
    build_document_records,
    chunk_page_text,
    normalize_text,
)


def test_normalize_text_preserves_hindi_and_punctuation():
    assert normalize_text("  छात्र\tवृत्ति\n\n\nनियम!  ") == "छात्र वृत्ति\n\nनियम!"


def test_chunk_page_text_respects_limit_and_overlap():
    text = " ".join(f"word{i}" for i in range(300))
    chunks = chunk_page_text(text, chunk_size=100, overlap=20)
    assert len(chunks) > 1
    assert all(len(chunk) <= 100 for chunk in chunks)
    assert chunks[0].split()[-1] in chunks[1].split()


def test_build_document_records_preserves_page_and_review_status(tmp_path: Path):
    pdf_path = tmp_path / "sample.pdf"
    document = fitz.open()
    page = document.new_page()
    page.insert_text((72, 72), "Scholarship eligibility evidence page one.")
    document.save(pdf_path)
    document.close()

    source = {
        "id": "sample_scheme",
        "scheme_name": "Sample Scheme",
        "authority": "Government department",
        "download_url": "https://example.gov/scheme.pdf",
        "source_page": "https://example.gov/scheme",
        "document_year_or_period": "2025-26",
        "status": "review_required",
    }
    records, report = build_document_records(source, pdf_path)
    assert records
    assert records[0]["page_number"] == 1
    assert records[0]["review_status"] == "review_required"
    assert records[0]["source_id"] == "sample_scheme"
    assert report["page_count"] == 1
    assert report["needs_ocr_review"] is False


def test_chunking_rejects_invalid_overlap():
    try:
        chunk_page_text("text", chunk_size=10, overlap=10)
    except ValueError:
        return
    raise AssertionError("Expected invalid overlap to raise ValueError")
