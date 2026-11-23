"""Extract page-aware text chunks from PDFs in data/raw.

Run from the repository root:
    python scripts/extract_scheme_pdfs.py
"""
from __future__ import annotations

import argparse
import json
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
    args = parser.parse_args()

    try:
        report = ingest_manifest(
            ROOT / "data" / "sources.json",
            ROOT / "data" / "raw",
            ROOT / "data" / "processed",
            chunk_size=args.chunk_size,
            overlap=args.overlap,
        )
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    print(json.dumps({
        "processed_documents": report["processed_document_count"],
        "chunks": report["chunk_count"],
        "missing_files": report["missing_files"],
        "report": str(ROOT / "data" / "processed" / "ingestion_report.json"),
        "chunks_file": str(ROOT / "data" / "processed" / "chunks.jsonl"),
    }, ensure_ascii=False, indent=2))
    if report["missing_files"]:
        print("Some manifest PDFs are missing; available files were still processed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
