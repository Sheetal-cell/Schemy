"""Manifest-backed document catalogue and safe PDF resolution."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

_REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_MANIFEST = _REPOSITORY_ROOT / "data" / "sources.json"
DEFAULT_PDF_DIRECTORY = _REPOSITORY_ROOT / "data" / "raw"


class DocumentNotFoundError(Exception):
    """Raised when a source ID is not present in the manifest."""


class DocumentCatalog:
    def __init__(
        self,
        manifest_path: str | Path | None = None,
        pdf_directory: str | Path | None = None,
    ) -> None:
        self.manifest_path = Path(
            manifest_path or os.getenv("DOCUMENT_MANIFEST_PATH", DEFAULT_MANIFEST)
        )
        self.pdf_directory = Path(
            pdf_directory or os.getenv("DOCUMENT_PDF_DIRECTORY", DEFAULT_PDF_DIRECTORY)
        )

    def _documents(self) -> list[dict[str, Any]]:
        if not self.manifest_path.is_file():
            raise RuntimeError("The SchemeGuide source manifest is unavailable")

        try:
            payload = json.loads(self.manifest_path.read_text(encoding="utf-8-sig"))
            documents = payload["documents"]
        except (OSError, json.JSONDecodeError, KeyError, TypeError) as exc:
            raise RuntimeError("The SchemeGuide source manifest is invalid") from exc

        if not isinstance(documents, list):
            raise RuntimeError("The SchemeGuide source manifest has no document list")

        return documents

    def get(self, source_id: str) -> dict[str, Any]:
        for document in self._documents():
            if document.get("id") == source_id:
                return document
        raise DocumentNotFoundError(source_id)

    def list(self) -> list[dict[str, Any]]:
        return self._documents()

    def pdf_path(self, source_id: str) -> Path:
        document = self.get(source_id)
        filename = document.get("filename")

        # Only simple manifest filenames are allowed. No directories or traversal.
        if (
            not isinstance(filename, str)
            or not filename
            or Path(filename).name != filename
            or "/" in filename
            or "\\" in filename
        ):
            raise RuntimeError("The manifest contains an unsafe document filename")

        root = self.pdf_directory.resolve()
        candidate = (root / filename).resolve()

        if candidate.parent != root:
            raise RuntimeError("The requested PDF path is outside the document directory")

        if not candidate.is_file():
            raise FileNotFoundError(filename)

        if candidate.suffix.lower() != ".pdf":
            raise RuntimeError("The requested source file is not a PDF")

        return candidate
