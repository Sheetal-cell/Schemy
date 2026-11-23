"""Download official scholarship PDFs listed in data/sources.json.

Run from the repository root:
    python scripts/download_scheme_pdfs.py

Safety properties:
- TLS certificate verification remains enabled; this script never disables SSL checks.
- HTTP 429/5xx and transient network failures are retried with backoff.
- Downloads are written to a temporary file and atomically renamed only after
  the PDF signature is validated.
- Existing files are preserved; invalid existing files are reported, not replaced.
- Documents without a direct URL must be obtained manually from their official
  source_page and saved using the manifest filename.
"""
from __future__ import annotations

import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "data" / "sources.json"
RAW_DIR = ROOT / "data" / "raw"
USER_AGENT = "SchemeGuide-Research/1.1 (official scholarship PDF collection)"
RETRIES = 3
RETRYABLE_HTTP_CODES = {408, 425, 429, 500, 502, 503, 504}


def is_pdf(path: Path) -> bool:
    try:
        with path.open("rb") as handle:
            return handle.read(5) == b"%PDF-"
    except OSError:
        return False


def download_one(url: str, destination: Path) -> int:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    last_error: Exception | None = None

    for attempt in range(RETRIES):
        temporary = destination.with_name(destination.name + ".part")
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                signature = response.read(5)
                if signature != b"%PDF-":
                    raise ValueError(
                        f"response is not a PDF (first bytes: {signature!r})"
                    )
                with temporary.open("wb") as output:
                    output.write(signature)
                    while True:
                        chunk = response.read(1024 * 1024)
                        if not chunk:
                            break
                        output.write(chunk)

            if not is_pdf(temporary):
                raise ValueError("downloaded file failed PDF signature validation")
            temporary.replace(destination)
            return destination.stat().st_size

        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code not in RETRYABLE_HTTP_CODES or attempt == RETRIES - 1:
                raise
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = exc
            # Certificate verification failures are not transient and must not
            # be worked around by disabling TLS verification.
            reason = getattr(exc, "reason", None)
            if isinstance(reason, Exception) and "CERTIFICATE_VERIFY_FAILED" in str(reason):
                raise
            if attempt == RETRIES - 1:
                raise
        finally:
            temporary = destination.with_name(destination.name + ".part")
            if temporary.exists():
                temporary.unlink()

        time.sleep(2 ** attempt)

    raise RuntimeError(f"download failed after retries: {last_error}")


def main() -> int:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    failed: list[tuple[str, str]] = []
    skipped: list[str] = []

    for item in manifest["documents"]:
        filename = item["filename"]
        destination = RAW_DIR / filename

        if destination.exists():
            if is_pdf(destination):
                print(f"SKIP (valid file already exists): {filename}")
                skipped.append(filename)
            else:
                message = "existing file is not a valid PDF; it was left untouched"
                print(f"FAILED: {filename}: {message}", file=sys.stderr)
                failed.append((filename, message))
            continue

        url = item.get("download_url")
        if not url:
            message = f"no direct download URL; obtain from {item.get('source_page', 'official source page')}"
            print(f"MANUAL: {filename}: {message}")
            continue

        try:
            size = download_one(url, destination)
            print(f"DOWNLOADED: {filename} ({size:,} bytes)")
        except Exception as exc:
            failed.append((filename, str(exc)))
            print(f"FAILED: {filename}: {exc}", file=sys.stderr)

    if failed:
        print("\nSome downloads failed. See each document's source_page in data/sources.json.")
        return 1

    print("\nDownload pass completed. MANUAL entries, if any, still need official-source review.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
