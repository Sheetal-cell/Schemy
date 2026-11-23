"""Extract page-aware text chunks from PDFs in data/raw.

Run from the repository root:
    python scripts/extract_scheme_pdfs.py --ocr
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
sys.path.insert(0, str(BACKEND))

from app.services.document_ingestion import ingest_manifest  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chunk-size", type=int, default=1200)
    parser.add_argument("--overlap", type=int, default=180)
    parser.add_argument("--ocr", action="store_true", help="OCR pages with no embedded text")
    parser.add_argument("--ocr-languages", default="eng+hin", help="Tesseract language codes, e.g. eng+hin")
    parser.add_argument("--ocr-dpi", type=int, default=300)
    parser.add_argument(
        "--tesseract-cmd", default=os.getenv("TESSERACT_CMD"),
        help="Optional path to tesseract.exe; defaults to PATH or TESSERACT_CMD",
    )
    args = parser.parse_args()

    try:
        report = ingest_manifest(
            ROOT / "data" / "sources.json",
            ROOT / "data" / "raw",
            ROOT / "data" / "processed",
            chunk_size=args.chunk_size,
            overlap=args.overlap,
            ocr_enabled=args.ocr,
            ocr_languages=args.ocr_languages,
            ocr_dpi=args.ocr_dpi,
            tesseract_cmd=args.tesseract_cmd,
        )
    except Exception as exc:
        print(f"ERROR: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1

    print(json.dumps({
        "processed_documents": report["processed_document_count"],
        "chunks": report["chunk_count"],
        "missing_files": report["missing_files"],
        "ocr_enabled": report["ocr_enabled"],
        "report": str(ROOT / "data" / "processed" / "ingestion_report.json"),
        "chunks_file": str(ROOT / "data" / "processed" / "chunks.jsonl"),
    }, ensure_ascii=False, indent=2))
    if report["missing_files"]:
        print("Some manifest PDFs are missing; available files were still processed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
