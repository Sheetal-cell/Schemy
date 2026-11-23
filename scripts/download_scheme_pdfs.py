
"""Download official scholarship PDFs listed in data/sources.json.

Run from repository root:
    python scripts/download_scheme_pdfs.py

Security:
- TLS certificate and hostname verification remain enabled.
- Uses certifi's trusted CA bundle.
- Never disables SSL verification.
- Retries temporary HTTP/network errors.
- Preserves existing valid PDFs.
- Validates PDF signature before saving.
"""

from __future__ import annotations

import json
import sys
import time
import ssl
import truststore
import urllib.error
import urllib.request
from pathlib import Path

try:
    import certifi
except ImportError:
    print(
        "ERROR: certifi is not installed.\n"
        "Run: python -m pip install certifi"
    )
    raise SystemExit(1)


ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "data" / "sources.json"
RAW_DIR = ROOT / "data" / "raw"

USER_AGENT = "SchemeGuide-Research/1.2"

RETRIES = 3
TIMEOUT = 60

RETRYABLE_HTTP_CODES = {
    408, 425, 429, 500, 502, 503, 504
}

SSL_CONTEXT = truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)


def is_pdf(path: Path) -> bool:
    try:
        with path.open("rb") as handle:
            return handle.read(5) == b"%PDF-"
    except OSError:
        return False


def download_one(url: str, destination: Path) -> int:

    if not url.startswith("https://"):
        raise ValueError("Only HTTPS download URLs are allowed")

    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/pdf,*/*",
        }
    )

    temporary = destination.with_name(
        destination.name + ".part"
    )

    last_error = None

    for attempt in range(RETRIES):

        try:
            with urllib.request.urlopen(
                request,
                timeout=TIMEOUT,
                context=SSL_CONTEXT
            ) as response:

                signature = response.read(5)

                if signature != b"%PDF-":
                    raise ValueError(
                        f"Response is not a PDF. "
                        f"First bytes: {signature!r}"
                    )

                with temporary.open("wb") as output:

                    output.write(signature)

                    while True:
                        chunk = response.read(1024 * 1024)

                        if not chunk:
                            break

                        output.write(chunk)

            if not is_pdf(temporary):
                raise ValueError(
                    "Downloaded file failed PDF validation"
                )

            temporary.replace(destination)

            return destination.stat().st_size

        except urllib.error.HTTPError as exc:

            last_error = exc

            if (
                exc.code not in RETRYABLE_HTTP_CODES
                or attempt == RETRIES - 1
            ):
                raise

            print(
                f"  HTTP {exc.code}: retrying "
                f"({attempt + 1}/{RETRIES})..."
            )

        except urllib.error.URLError as exc:

            last_error = exc

            reason = getattr(exc, "reason", None)

            if (
                "CERTIFICATE_VERIFY_FAILED" in str(exc)
                or "hostname" in str(exc).lower()
            ):
                raise RuntimeError(
                    "TLS verification failed. "
                    "Check the official source URL and certificate. "
                    "SSL verification was NOT bypassed."
                ) from exc

            if attempt == RETRIES - 1:
                raise

            print(
                f"  Network error: {exc}. "
                f"Retrying ({attempt + 1}/{RETRIES})..."
            )

        except (TimeoutError, ConnectionError) as exc:

            last_error = exc

            if attempt == RETRIES - 1:
                raise

            print(
                f"  Connection error: {exc}. "
                f"Retrying ({attempt + 1}/{RETRIES})..."
            )

        finally:

            if temporary.exists():
                temporary.unlink()

        time.sleep(2 ** attempt)

    raise RuntimeError(
        f"Download failed after retries: {last_error}"
    )


def main() -> int:

    RAW_DIR.mkdir(parents=True, exist_ok=True)

    if not MANIFEST.exists():
        print(f"ERROR: Manifest not found: {MANIFEST}")
        return 1

    try:
        manifest = json.loads(
            MANIFEST.read_text(encoding="utf-8")
        )
    except (json.JSONDecodeError, OSError) as exc:
        print(f"ERROR: Cannot read manifest: {exc}")
        return 1

    documents = manifest.get("documents", [])

    if not isinstance(documents, list):
        print("ERROR: Manifest documents must be a list.")
        return 1

    downloaded = []
    skipped = []
    failed = []
    manual = []

    print("\n========== SCHEMEGUIDE PDF DOWNLOADER ==========\n")

    for item in documents:

        filename = item.get("filename", "")
        url = item.get("download_url")

        if not filename or Path(filename).name != filename:
            failed.append((filename or "UNKNOWN", "Invalid filename"))
            print(f"FAILED: {filename}: Invalid filename")
            continue

        destination = RAW_DIR / filename

        print(f"\nProcessing: {filename}")

        # Preserve existing valid PDFs.
        if destination.exists():

            if is_pdf(destination):
                print("SKIPPED: Valid PDF already exists")
                skipped.append(filename)
            else:
                message = "Existing file is invalid; left untouched"
                print(f"FAILED: {message}")
                failed.append((filename, message))

            continue

        if not url:
            message = (
                f"No direct URL. Obtain manually from "
                f"{item.get('source_page', 'official source page')}"
            )
            print(f"MANUAL: {message}")
            manual.append(filename)
            continue

        try:
            size = download_one(url, destination)

            print(
                f"DOWNLOADED: {filename} "
                f"({size:,} bytes)"
            )

            downloaded.append(filename)

        except Exception as exc:

            message = str(exc)

            print(f"FAILED: {message}")

            failed.append((filename, message))

    print("\n========== DOWNLOAD SUMMARY ==========")

    print(f"Downloaded : {len(downloaded)}")
    print(f"Skipped    : {len(skipped)}")
    print(f"Manual     : {len(manual)}")
    print(f"Failed     : {len(failed)}")

    if failed:
        print("\nFailed documents:")

        for filename, error in failed:
            print(f"\n- {filename}")
            print(f"  Reason: {error}")

    print("\nPDF directory:")
    print(RAW_DIR)

    if failed:
        print("\nSome documents still need attention.")
        return 1

    print("\nDownload pass completed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
