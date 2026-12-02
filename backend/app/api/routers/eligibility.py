import json
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException

from app.schemas.schemes import (
    EvaluateRequest,
    EvaluateResponse,
    RuleView,
    SchemeDetail,
    SchemeSummary,
)
from app.services.ranking import rank_verdicts
from app.services.rule_engine import RuleEngine, SchemeRules, _flatten
from app.services.rule_freshness import freshness
from app.services.rule_loader import load_schemes

ROOT = Path(__file__).resolve().parents[4]
RULES_DIR = ROOT / "data" / "gold"
SOURCES_FILE = ROOT / "data" / "sources.json"

router = APIRouter(tags=["eligibility"])


def _sources() -> dict[str, dict[str, Any]]:
    documents = json.loads(SOURCES_FILE.read_text(encoding="utf-8"))["documents"]
    items = list(documents.values()) if isinstance(documents, dict) else documents
    return {doc["id"]: doc for doc in items if doc.get("status") != "reference_only"}


def _rules() -> dict[str, SchemeRules]:
    return {rules.scheme_id: rules for rules in load_schemes(RULES_DIR)}


def _summary(doc: dict[str, Any], rules: SchemeRules | None) -> SchemeSummary:
    fresh = freshness(rules) if rules else {}
    return SchemeSummary(
        scheme_id=doc["id"],
        name=doc["scheme_name"],
        authority=doc["authority"],
        level="central",
        benefit_summary="",
        rules_verified=bool(rules and rules.verified),
        official_url=doc.get("source_page") or doc.get("download_url") or "",
        source_status=doc.get("status") or "unknown",
        may_be_outdated=doc.get("status") == "historical_review_required",
        rules_effective_from=fresh.get("rules_effective_from"),
    )


@router.post("/eligibility/evaluate", response_model=EvaluateResponse)
def evaluate(request: EvaluateRequest) -> EvaluateResponse:
    rules = _rules()
    wanted = request.scheme_ids or list(rules)
    unknown = [scheme_id for scheme_id in wanted if scheme_id not in rules]
    if unknown:
        raise HTTPException(status_code=404, detail=f"No rules for: {', '.join(unknown)}")
    profile = request.profile.model_dump(exclude_none=True)
    verdicts = RuleEngine().evaluate(profile, [rules[scheme_id] for scheme_id in wanted])
    docs = _sources()
    filled = []
    for verdict in verdicts:
        scheme_rules = rules[verdict.scheme_id]
        update: dict[str, Any] = {
            "rules_effective_from": freshness(scheme_rules)["rules_effective_from"],
            "may_be_outdated": freshness(scheme_rules)["may_be_outdated"],
        }
        doc = docs.get(verdict.scheme_id)
        if doc:
            summary = _summary(doc, scheme_rules)
            update.update(
                scheme_name=summary.name,
                authority=summary.authority,
                official_url=summary.official_url,
            )
        filled.append(verdict.model_copy(update=update))
    return EvaluateResponse(verdicts=rank_verdicts(filled))


@router.get("/schemes", response_model=list[SchemeSummary])
def list_schemes(lang: str = "en") -> list[SchemeSummary]:
    rules = _rules()
    return [_summary(doc, rules.get(scheme_id)) for scheme_id, doc in _sources().items()]


@router.get("/schemes/{scheme_id}", response_model=SchemeDetail)
def scheme_detail(scheme_id: str, lang: str = "en") -> SchemeDetail:
    doc = _sources().get(scheme_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="Unknown scheme")
    rules = _rules().get(scheme_id)
    views = [
        RuleView(
            condition_id=c.id,
            label=c.id,
            field=c.field,
            op=c.op,
            value=str(c.value),
            source_chunk_id=c.source_chunk_id,
        )
        for c in (_flatten(rules.rules) if rules else [])
    ]
    return SchemeDetail(
        **_summary(doc, rules).model_dump(),
        rules=views,
        required_documents=rules.required_documents if rules else [],
        source_doc_id=scheme_id,
    )
