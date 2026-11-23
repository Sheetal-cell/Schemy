from pathlib import Path

import pymupdf

import app.services.document_ingestion as ingestion
from app.services.document_ingestion import (
    build_document_records,
    chunk_page_sections,
    chunk_page_text,
    extract_pdf_pages,
    normalize_text,
)


def test_normalize_text_preserves_hindi_and_punctuation():
    assert normalize_text("  छात्र\tवृत्ति\n\n\nनियम!  ") == "छात्र वृत्ति\n\nनियम!"


def test_chunk_page_text_respects_limit_and_overlap():
    text = " ".join(f"word{i}" for i in range(300))
    chunks = chunk_page_text(text, chunk_size=100, overlap=20)
    assert len(chunks) > 1
    assert all(len(chunk) <= 100 for chunk in chunks)
    assert chunks[0][-15:] in chunks[1]


def test_build_document_records_preserves_page_and_review_status(tmp_path: Path):
    pdf_path = tmp_path / "sample.pdf"
    document = pymupdf.open()
    page = document.new_page()
    page.insert_text((72, 72), "Scholarship eligibility evidence page one.")
    document.save(pdf_path)
    document.close()
    source = {
        "id": "sample_scheme", "scheme_name": "Sample Scheme",
        "authority": "Government department",
        "download_url": "https://example.gov/scheme.pdf",
        "source_page": "https://example.gov/scheme",
        "document_year_or_period": "2025-26", "status": "review_required",
    }
    records, report = build_document_records(source, pdf_path)
    assert records
    assert records[0]["page_number"] == 1
    assert records[0]["review_status"] == "review_required"
    assert records[0]["source_id"] == "sample_scheme"
    assert records[0]["extraction_method"] == "text"
    assert report["page_count"] == 1
    assert report["needs_ocr_review"] is False


def test_ocr_runs_only_on_pages_without_text_layer(tmp_path: Path, monkeypatch):
    pdf_path = tmp_path / "image_only.pdf"
    document = pymupdf.open()
    document.new_page()
    document.save(pdf_path)
    document.close()
    calls = []

    def fake_ocr(page, *, languages, dpi, tesseract_cmd):
        calls.append((languages, dpi, tesseract_cmd))
        return "छात्रवृत्ति पात्रता नियम"

    monkeypatch.setattr(ingestion, "_run_ocr", fake_ocr)
    pages, info = extract_pdf_pages(
        pdf_path, ocr_enabled=True, ocr_languages="eng+hin", ocr_dpi=300
    )
    assert calls == [("eng+hin", 300, None)]
    assert pages[0]["text"] == "छात्रवृत्ति पात्रता नियम"
    assert pages[0]["extraction_method"] == "ocr"
    assert info["ocr_pages_processed"] == [1]
    assert info["ocr_errors"] == []


def test_ocr_failure_is_reported_not_silently_ignored(tmp_path: Path, monkeypatch):
    pdf_path = tmp_path / "image_only.pdf"
    document = pymupdf.open()
    document.new_page()
    document.save(pdf_path)
    document.close()

    def failing_ocr(*args, **kwargs):
        raise RuntimeError("Tesseract unavailable")

    monkeypatch.setattr(ingestion, "_run_ocr", failing_ocr)
    pages, info = extract_pdf_pages(pdf_path, ocr_enabled=True)
    assert pages[0]["is_text_empty"] is True
    assert info["ocr_errors"][0]["page_number"] == 1
    assert "Tesseract unavailable" in info["ocr_errors"][0]["error"]


def test_chunking_rejects_invalid_overlap():
    try:
        chunk_page_text("text", chunk_size=10, overlap=10)
    except ValueError:
        return
    raise AssertionError("Expected invalid overlap to raise ValueError")


def test_structure_aware_chunking_tracks_numbered_sections():
    text = (
        "1. Eligibility Criteria\nApplicants must be enrolled in a recognized institution.\n"
        "1.1 Income Limit\nAnnual family income must not exceed the prescribed limit.\n"
        "2. Scholarship Amount\nThe amount depends on the course level."
    )
    chunks = chunk_page_sections(text, chunk_size=500, overlap=40)
    assert len(chunks) == 3
    assert chunks[0]["section_path"] == ["1. Eligibility Criteria"]
    assert chunks[1]["section_path"] == [
        "1. Eligibility Criteria", "1.1 Income Limit"
    ]
    assert chunks[2]["section_path"] == ["2. Scholarship Amount"]
    assert "Income Limit" in chunks[1]["text"]


def test_lowercase_roman_eligibility_item_stays_under_parent_section():
    text = (
        "4. Eligibility for Scholarship\n"
        "i. Students who are above 80th percentile of successful candidates "
        "in the relevant stream from the respective Board of Examination."
    )
    chunks = chunk_page_sections(text, chunk_size=500, overlap=40)
    assert len(chunks) == 1
    assert chunks[0]["section_title"] == "4. Eligibility for Scholarship"
    assert chunks[0]["section_path"] == ["4. Eligibility for Scholarship"]
    assert "i. Students who are above 80th percentile" in chunks[0]["text"]
    assert ingestion._heading_level("i. Students who are above 80th percentile") is None
    assert ingestion._heading_level("I. DEFINITIONS") == 1


def test_structure_aware_chunking_keeps_unheaded_text_unsectioned():
    chunks = chunk_page_sections(
        "Students must submit the application before the deadline.",
        chunk_size=500,
        overlap=40,
    )
    assert len(chunks) == 1
    assert chunks[0]["section_path"] == []
    assert chunks[0]["section_title"] is None


def test_structure_aware_chunking_preserves_hindi_headings():
    chunks = chunk_page_sections(
        "पात्रता मानदंड\nआवेदक मान्यता प्राप्त संस्थान में अध्ययनरत होना चाहिए।",
        chunk_size=500,
        overlap=40,
    )
    assert chunks[0]["section_title"] == "पात्रता मानदंड"
    assert "पात्रता मानदंड" in chunks[0]["text"]
def test_roman_list_items_are_not_detected_as_headings():
    examples = [
        "i. Institutions of National Importance;",
        "iii. Deemed Universities;",
        "Iv. All Private Universities recognized by State/Centre;",
        "Vi. Recognized schools/colleges for Classes XI and class XII;",
        "Vil. Diploma granting Institutions as recognized by State/UT Governments;",
    ]

    for line in examples:
        assert ingestion._heading_level(line) is None


def test_uppercase_roman_heading_is_detected():
    assert ingestion._heading_level("I. DEFINITIONS") == 1


def test_uppercase_roman_list_item_is_not_detected():
    assert ingestion._heading_level(
        "I. All Private Universities recognized by State/Centre;"
    ) is None

def test_consecutive_initial_uppercase_lines_form_one_title_section():
    text = (
        "GUIDELINES\n"
        "POST MATRIC SCHOLARSHIPS\n"
        "TO THE STUDENTS BELONGING TO\n"
        "SCHEDULED CASTES\n"
        "Government of India"
    )

    chunks = chunk_page_sections(text, chunk_size=1200, overlap=180)

    assert len(chunks) == 1
    assert chunks[0]["section_title"] == (
        "GUIDELINES POST MATRIC SCHOLARSHIPS "
        "TO THE STUDENTS BELONGING TO SCHEDULED CASTES"
    )
    assert chunks[0]["section_index"] == 1
    assert "GUIDELINES\nPOST MATRIC SCHOLARSHIPS" in chunks[0]["text"]


def test_numbered_heading_after_initial_title_starts_new_section():
    text = (
        "GUIDELINES\n"
        "POST MATRIC SCHOLARSHIPS\n"
        "General information about the scheme.\n"
        "1. Objective\n"
        "The objective of this scheme is to support students."
    )

    chunks = chunk_page_sections(text, chunk_size=1200, overlap=180)

    assert len(chunks) == 2
    assert chunks[0]["section_index"] == 1
    assert chunks[1]["section_index"] == 2
    assert chunks[1]["section_title"] == "1. Objective"
    assert chunks[1]["section_path"] == ["1. Objective"]

def test_initial_uppercase_title_lines_group_across_blank_lines():
    text = (
        "FIRST TITLE LINE\n"
        "\n"
        "SECOND TITLE LINE\n"
        "\n"
        "THIRD TITLE LINE\n"
        "\n"
        "1. Objective\n"
        "The objective is to provide assistance."
    )

    chunks = chunk_page_sections(text, chunk_size=500, overlap=40)

    assert chunks[0]["section_title"] == (
        "FIRST TITLE LINE SECOND TITLE LINE THIRD TITLE LINE"
    )
    assert chunks[0]["section_path"] == [
        "FIRST TITLE LINE SECOND TITLE LINE THIRD TITLE LINE"
    ]
    assert chunks[1]["section_title"] == "1. Objective"