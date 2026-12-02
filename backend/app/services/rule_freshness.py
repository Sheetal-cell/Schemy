import json
import re
from datetime import date
from pathlib import Path
from typing import Any

from app.services.rule_engine import SchemeRules

SOURCES_FILE = Path(__file__).resolve().parents[3] / "data" / "sources.json"
OUTDATED_STATUSES = {"historical_review_required"}


def effective_from(academic_year: str) -> date | None:
    match = re.search(r"(\d{4})", academic_year)
    return date(int(match.group(1)), 4, 1) if match else None


def source_status(scheme_id: str, sources_file: Path = SOURCES_FILE) -> str | None:
    documents = json.loads(sources_file.read_text(encoding="utf-8"))["documents"]
    items = list(documents.values()) if isinstance(documents, dict) else documents
    for doc in items:
        if doc["id"] == scheme_id:
            return doc.get("status")
    return None


def freshness(rules: SchemeRules, sources_file: Path = SOURCES_FILE) -> dict[str, Any]:
    status = source_status(rules.scheme_id, sources_file)
    return {
        "rules_effective_from": effective_from(rules.academic_year),
        "may_be_outdated": status in OUTDATED_STATUSES,
        "source_status": status or "unknown",
    }
