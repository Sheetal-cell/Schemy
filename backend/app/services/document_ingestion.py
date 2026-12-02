"""Page-aware PDF extraction, OCR, and structure-aware chunking.

OCR is attempted only for pages without a usable text layer. Extracted text is
retrieval evidence, never an automatically verified eligibility ruleset.
"""

from __future__ import annotations

import hashlib
import json
import re
from io import BytesIO
from pathlib import Path
from typing import Any

import pymupdf

_NUMBERED_HEADING = re.compile(r"^\s*(\d+(?:\.\d+)*)[.)]?\s+\S")
_ROMAN_HEADING = re.compile(r"^\s*([IVXLCDM]+)[.)]?\s+(.+)$")
_KEYWORD_HEADING = re.compile(
    r"^\s*(?:chapter|section|schedule|annex(?:ure)?|appendix|part|"
    r"\u0905\u0927\u094d\u092f\u093e\u092f|"
    r"\u0916\u0902\u0921|"
    r"\u0905\u0928\u0941\u0938\u0942\u091a\u0940|"
    r"\u092a\u0930\u093f\u0936\u093f\u0937\u094d\u091f)(?=\s|$)",
    re.I,
)
_KNOWN_HEADING = re.compile(
    r"^\s*(?:eligibility(?: criteria)?|income limit|scholarship amount|"
    r"selection process|application process|documents required|"
    r"\u092a\u093e\u0924\u094d\u0930\u0924\u093e"
    r"(?: \u092e\u093e\u0928\u0926\u0902\u0921)?|"
    r"\u0906\u092f \u0938\u0940\u092e\u093e|"
    r"\u091b\u093e\u0924\u094d\u0930\u0935\u0943\u0924\u094d\u0924\u093f "
    r"\u0930\u093e\u0936\u093f|"
    r"\u091a\u092f\u0928 \u092a\u094d\u0930\u0915\u094d\u0930\u093f\u092f\u093e|"
    r"\u0906\u0935\u0947\u0926\u0928 \u092a\u094d\u0930\u0915\u094d\u0930\u093f\u092f\u093e|"
    r"\u0906\u0935\u0936\u094d\u092f\u0915 \u0926\u0938\u094d\u0924\u093e\u0935\u0947\u091c"
    r")\s*:?\s*$",
    re.I,
)


def normalize_text(value: str) -> str:
    """Normalize whitespace without deleting meaningful punctuation or Hindi text."""
    value = value.replace("\u00ad", "")
    value = re.sub(r"[ \t]+", " ", value)
    value = re.sub(r"\n{3,}", "\n\n", value)
    return value.strip()


def _is_uppercase_heading(candidate: str) -> bool:
    """Identify short, punctuation-light uppercase heading lines."""
    letters = [char for char in candidate if char.isalpha()]
    if not 5 <= len(candidate) <= 90 or len(letters) < 4:
        return False

    uppercase_ratio = sum(char.isupper() for char in letters) / len(letters)
    has_sentence_punctuation = bool(re.search(r"[.!?;]", candidate))
    return uppercase_ratio >= 0.85 and not has_sentence_punctuation


def _heading_level(line: str) -> int | None:
    """Return a conservative heading depth; avoid classifying ordinary sentences."""
    candidate = line.strip()
    if not candidate or len(candidate) > 120:
        return None
    numbered = _NUMBERED_HEADING.match(candidate)
    if numbered:
        return numbered.group(1).count(".") + 1
    roman = _ROMAN_HEADING.match(candidate)
    if roman:
        title = roman.group(2)
        letters = [char for char in title if char.isalpha()]
        if letters and all(char.isupper() for char in letters):
            return 1
    if _KEYWORD_HEADING.match(candidate) or _KNOWN_HEADING.match(candidate):
        return 1
    letters = [char for char in candidate if char.isalpha()]
    if 5 <= len(candidate) <= 90 and len(letters) >= 4:
        # Many government PDFs print section titles in uppercase. Restrict this
        # heuristic to short, punctuation-light lines to avoid prose false positives.
        if _is_uppercase_heading(candidate):
            return 1
    return None


def chunk_page_text(text: str, *, chunk_size: int = 1200, overlap: int = 180) -> list[str]:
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
            paragraph = paragraph[max(cut - overlap, 0) :].lstrip()
        candidate = f"{current}\n\n{paragraph}" if current else paragraph
        if len(candidate) <= chunk_size:
            current = candidate
        else:
            emit(current)
            tail = current[-overlap:] if overlap else ""
            current = f"{tail}\n{paragraph}".strip() if tail else paragraph
    emit(current)
    return chunks


def chunk_page_sections(
    text: str, *, chunk_size: int = 1200, overlap: int = 180
) -> list[dict[str, Any]]:
    """Chunk one page while retaining detected section hierarchy.

    Section detection is deliberately conservative. When no heading is detected,
    content remains in a single unsectioned block. Page boundaries are enforced by
    the caller, so a section can never cause chunks to cross PDF pages.
    """
    normalized = normalize_text(text)
    if not normalized:
        return []

    lines = [line.strip() for line in normalized.splitlines()]

    # Combine consecutive uppercase title lines at the beginning of a page.
    # Combine consecutive uppercase title lines at the beginning of a page.
    # PDF normalization may insert blank lines between separate text blocks.
    title_lines: list[str] = []
    title_end = 0
    blank_lines = 0

    for index, line in enumerate(lines):
        if not line:
            blank_lines += 1
            if blank_lines > 2:
                break
            continue

        if _is_uppercase_heading(line):
            title_lines.append(line)
            title_end = index + 1
            blank_lines = 0
        else:
            break

    section_stack: list[tuple[int, str]] = []
    segments: list[dict[str, Any]] = []
    body: list[str] = []
    active_path: list[str] = []
    active_title: str | None = None
    section_index = 0

    if len(title_lines) >= 2:
        combined_title = " ".join(title_lines)
        section_stack.append((1, combined_title))
        active_path = [combined_title]
        active_title = combined_title
        section_index = 1
        body.extend(title_lines)
        lines = lines[title_end:]

    def flush_body() -> None:
        nonlocal body
        content = "\n".join(line for line in body if line).strip()
        if content:
            segments.append(
                {
                    "text": content,
                    "section_path": list(active_path),
                    "section_title": active_title,
                    "section_index": section_index,
                }
            )
        body = []

    for line in lines:
        level = _heading_level(line)
        if level is not None:
            flush_body()
            section_index += 1
            while section_stack and section_stack[-1][0] >= level:
                section_stack.pop()
            section_stack.append((level, line))
            active_path = [title for _, title in section_stack]
            active_title = line
            # Keep the heading in the evidence text as well as in metadata.
            body.append(line)
        else:
            body.append(line)
    flush_body()

    # If no heading was detected, the section metadata remains explicitly empty.
    result: list[dict[str, Any]] = []
    for segment in segments:
        for part_index, chunk in enumerate(
            chunk_page_text(segment["text"], chunk_size=chunk_size, overlap=overlap), start=1
        ):
            result.append(
                {
                    **segment,
                    "text": chunk,
                    "part_index": part_index,
                }
            )
    return result


def _run_ocr(page: pymupdf.Page, *, languages: str, dpi: int, tesseract_cmd: str | None) -> str:
    """OCR one rendered PDF page. Requires Tesseract plus pytesseract and Pillow."""
    import pytesseract
    from PIL import Image

    if tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd
    pixmap = page.get_pixmap(dpi=dpi, alpha=False)
    image = Image.open(BytesIO(pixmap.tobytes("png")))
    return normalize_text(pytesseract.image_to_string(image, lang=languages))


def extract_pdf_pages(
    pdf_path: Path,
    *,
    ocr_enabled: bool = False,
    ocr_languages: str = "eng+hin",
    ocr_dpi: int = 300,
    tesseract_cmd: str | None = None,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Extract text page-by-page; optionally OCR pages with no text layer."""
    if ocr_dpi < 150 or ocr_dpi > 600:
        raise ValueError("OCR DPI must be between 150 and 600")
    pages: list[dict[str, Any]] = []
    ocr_errors: list[dict[str, Any]] = []
    ocr_page_numbers: list[int] = []
    with pymupdf.open(pdf_path) as document:
        metadata = document.metadata or {}
        for page_index, page in enumerate(document):
            page_number = page_index + 1
            text = normalize_text(page.get_text("text", sort=True))
            extraction_method = "text" if text else "none"
            if not text and ocr_enabled:
                try:
                    text = _run_ocr(
                        page,
                        languages=ocr_languages,
                        dpi=ocr_dpi,
                        tesseract_cmd=tesseract_cmd,
                    )
                    if text:
                        extraction_method = "ocr"
                        ocr_page_numbers.append(page_number)
                    else:
                        ocr_errors.append(
                            {
                                "page_number": page_number,
                                "error": "OCR completed but returned no text",
                            }
                        )
                except Exception as exc:
                    ocr_errors.append(
                        {
                            "page_number": page_number,
                            "error": f"{type(exc).__name__}: {exc}",
                        }
                    )
            pages.append(
                {
                    "page_number": page_number,
                    "text": text,
                    "char_count": len(text),
                    "is_text_empty": not bool(text),
                    "extraction_method": extraction_method,
                }
            )
        info = {
            "page_count": len(document),
            "title": metadata.get("title") or None,
            "author": metadata.get("author") or None,
            "pdf_metadata_creation_date": metadata.get("creationDate") or None,
            "ocr_pages_processed": ocr_page_numbers,
            "ocr_errors": ocr_errors,
            "ocr_enabled": ocr_enabled,
            "ocr_languages": ocr_languages if ocr_enabled else None,
            "ocr_dpi": ocr_dpi if ocr_enabled else None,
        }
    return pages, info


def build_document_records(
    source: dict[str, Any],
    pdf_path: Path,
    *,
    chunk_size: int = 1200,
    overlap: int = 180,
    ocr_enabled: bool = False,
    ocr_languages: str = "eng+hin",
    ocr_dpi: int = 300,
    tesseract_cmd: str | None = None,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    pages, pdf_info = extract_pdf_pages(
        pdf_path,
        ocr_enabled=ocr_enabled,
        ocr_languages=ocr_languages,
        ocr_dpi=ocr_dpi,
        tesseract_cmd=tesseract_cmd,
    )
    digest = hashlib.sha256(pdf_path.read_bytes()).hexdigest()
    records: list[dict[str, Any]] = []
    empty_pages: list[int] = []
    for page in pages:
        if page["is_text_empty"]:
            empty_pages.append(page["page_number"])
            continue
        page_chunks = chunk_page_sections(page["text"], chunk_size=chunk_size, overlap=overlap)
        for chunk_index, chunk in enumerate(page_chunks, start=1):
            records.append(
                {
                    "chunk_id": f"{source['id']}:p{page['page_number']}:c{chunk_index}",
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
                    "section_index": chunk["section_index"],
                    "section_title": chunk["section_title"],
                    "section_path": chunk["section_path"],
                    "extraction_method": page["extraction_method"],
                    "ocr_languages": (
                        pdf_info["ocr_languages"] if page["extraction_method"] == "ocr" else None
                    ),
                    "text": chunk["text"],
                    "char_count": len(chunk["text"]),
                }
            )
    report = {
        "source_id": source["id"],
        "filename": pdf_path.name,
        "file_sha256": digest,
        **pdf_info,
        "pages_with_no_extractable_text": empty_pages,
        "extracted_chunk_count": len(records),
        "sectioned_chunk_count": sum(bool(record["section_path"]) for record in records),
        "needs_ocr_review": bool(empty_pages or pdf_info["ocr_errors"]),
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
    ocr_enabled: bool = False,
    ocr_languages: str = "eng+hin",
    ocr_dpi: int = 300,
    tesseract_cmd: str | None = None,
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
            reports.append(
                {
                    "source_id": source["id"],
                    "filename": pdf_path.name,
                    "error": "File is not a valid PDF signature",
                    "review_status": source.get("status", "review_required"),
                }
            )
            continue
        try:
            records, report = build_document_records(
                source,
                pdf_path,
                chunk_size=chunk_size,
                overlap=overlap,
                ocr_enabled=ocr_enabled,
                ocr_languages=ocr_languages,
                ocr_dpi=ocr_dpi,
                tesseract_cmd=tesseract_cmd,
            )
            all_records.extend(records)
            reports.append(report)
        except Exception as exc:
            reports.append(
                {
                    "source_id": source["id"],
                    "filename": pdf_path.name,
                    "error": f"{type(exc).__name__}: {exc}",
                    "review_status": source.get("status", "review_required"),
                }
            )
    chunks_path = output_dir / "chunks.jsonl"
    with chunks_path.open("w", encoding="utf-8", newline="\n") as handle:
        for record in all_records:
            handle.write(json.dumps(record, ensure_ascii=False) + "\n")
    report_payload = {
        "schema_version": "1.2",
        "chunk_count": len(all_records),
        "processed_document_count": sum("error" not in item for item in reports),
        "missing_files": missing,
        "documents": reports,
        "ocr_enabled": ocr_enabled,
        "warning": (
            "Extracted text is retrieval evidence only, not a verified eligibility "
            "ruleset. OCR output requires manual quality review before use."
        ),
    }
    (output_dir / "ingestion_report.json").write_text(
        json.dumps(report_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report_payload
