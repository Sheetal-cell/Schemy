"""Download the official PDF sources listed in data/sources.json into data/raw.

Run from the repository root:
    python scripts/download_scheme_pdfs.py

The script validates the PDF signature and never silently overwrites an existing file.
"""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "data" / "sources.json"
RAW_DIR = ROOT / "data" / "raw"
USER_AGENT = "SchemeGuide-Research/1.0 (official scholarship PDF collection)"


def main() -> int:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    failed = []

    for item in manifest["documents"]:
        filename = item["filename"]
        url = item["download_url"]
        destination = RAW_DIR / filename

        if destination.exists():
            print(f"SKIP (already exists): {filename}")
            continue

        request = urllib.request.Request(
            url,
            headers={"User-Agent": USER_AGENT},
        )
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                payload = response.read()
            if not payload.startswith(b"%PDF-"):
                raise ValueError("response is not a PDF (missing %PDF- signature)")
            destination.write_bytes(payload)
            print(f"DOWNLOADED: {filename} ({len(payload):,} bytes)")
        except (urllib.error.URLError, TimeoutError, ValueError, OSError) as exc:
            failed.append((filename, str(exc)))
            print(f"FAILED: {filename}: {exc}", file=sys.stderr)

    if failed:
        print("\nSome downloads failed. Retry them manually from the source URLs in data/sources.json.")
        return 1

    print("\nAll source PDFs are present in data/raw/.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
