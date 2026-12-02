import json
from datetime import date
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.routers import eligibility
from app.services.rule_engine import Condition, RuleGroup, SchemeRules
from app.services.rule_freshness import effective_from, freshness

app = FastAPI()
app.include_router(eligibility.router, prefix="/api/v1")
client = TestClient(app)


def _empty(scheme_id: str, year: str) -> SchemeRules:
    return SchemeRules(scheme_id=scheme_id, academic_year=year, rules=RuleGroup(logic="ALL"))


def test_effective_date_comes_from_the_academic_year() -> None:
    assert effective_from("2022-23 onwards") == date(2022, 4, 1)
    assert effective_from("no year here") is None


def test_old_documents_are_flagged(tmp_path: Path) -> None:
    sources = {
        "documents": [
            {"id": "old_scheme", "status": "historical_review_required"},
            {"id": "newer_scheme", "status": "review_required"},
        ]
    }
    path = tmp_path / "sources.json"
    path.write_text(json.dumps(sources), encoding="utf-8")
    old = freshness(_empty("old_scheme", "2019-20"), path)
    assert old["may_be_outdated"] is True
    assert old["source_status"] == "historical_review_required"
    assert old["rules_effective_from"] == date(2019, 4, 1)
    assert freshness(_empty("newer_scheme", "2024-25"), path)["may_be_outdated"] is False
    assert freshness(_empty("missing", "2024-25"), path)["source_status"] == "unknown"


def test_real_library_marks_the_historical_documents() -> None:
    assert freshness(_empty("pms_sc", "2021-22"))["may_be_outdated"] is True
    assert (
        freshness(_empty("csss_college_university_guidelines", "2022-23 onwards"))[
            "may_be_outdated"
        ]
        is False
    )


def test_scheme_list_carries_the_flag() -> None:
    schemes = {item["scheme_id"]: item for item in client.get("/api/v1/schemes").json()}
    assert schemes["pms_sc"]["may_be_outdated"] is True
    assert schemes["csss_college_university_guidelines"]["may_be_outdated"] is False


def test_evaluate_shows_the_outdated_flag(tmp_path: Path, monkeypatch) -> None:
    rules = SchemeRules(
        scheme_id="pms_sc",
        academic_year="2021-22",
        verified=True,
        rules=RuleGroup(
            logic="ALL",
            items=[
                Condition(
                    id="income",
                    field="annual_family_income_inr",
                    op="lte",
                    value=250000,
                    source_chunk_id="x",
                ),
            ],
        ),
    )
    (tmp_path / "pms_sc.json").write_text(
        json.dumps(rules.model_dump(mode="json")), encoding="utf-8"
    )
    monkeypatch.setattr(eligibility, "RULES_DIR", tmp_path)
    reply = client.post(
        "/api/v1/eligibility/evaluate", json={"profile": {"annual_family_income_inr": 100000}}
    )
    verdict = reply.json()["verdicts"][0]
    assert verdict["may_be_outdated"] is True
    assert verdict["rules_effective_from"] == "2021-04-01"
