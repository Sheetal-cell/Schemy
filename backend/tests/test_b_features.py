import json
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.routers import eligibility
from app.schemas.eligibility import SchemeVerdict
from app.services.answer_parser import parse_answer
from app.services.ranking import rank_verdicts
from app.services.rule_engine import Condition, RuleEngine, RuleGroup, SchemeRules

app = FastAPI()
app.include_router(eligibility.router, prefix="/api/v1")
client = TestClient(app)


def _income_rules(scheme_id: str, limit: float) -> SchemeRules:
    return SchemeRules(
        scheme_id=scheme_id,
        academic_year="2026-27",
        verified=True,
        rules=RuleGroup(
            logic="ALL",
            items=[
                Condition(
                    id="income",
                    field="annual_family_income_inr",
                    op="lte",
                    value=limit,
                    source_chunk_id="demo-p1",
                ),
            ],
        ),
    )


def test_near_miss_sentence_when_exactly_one_rule_fails() -> None:
    rules = SchemeRules(
        scheme_id="d",
        academic_year="2026-27",
        verified=True,
        rules=RuleGroup(
            logic="ALL",
            items=[
                Condition(
                    id="income",
                    field="annual_family_income_inr",
                    op="lte",
                    value=250000,
                    source_chunk_id="demo-p1",
                ),
                Condition(
                    id="level",
                    field="class_level",
                    op="in",
                    value=["ug", "pg"],
                    source_chunk_id="demo-p1",
                ),
            ],
        ),
    )
    close = RuleEngine().evaluate(
        {"annual_family_income_inr": 300000, "class_level": "ug"}, [rules]
    )[0]
    assert close.verdict == "NOT_ELIGIBLE"
    assert "50000" in close.near_miss
    far = RuleEngine().evaluate(
        {"annual_family_income_inr": 300000, "class_level": "class_10"}, [rules]
    )[0]
    assert far.near_miss is None


def test_ranking_puts_the_best_news_first() -> None:
    def verdict(name: str, kind: str, near: str | None = None) -> SchemeVerdict:
        return SchemeVerdict(scheme_id=name, verdict=kind, near_miss=near, rules_verified=True)

    ranked = rank_verdicts(
        [
            verdict("a", "NOT_ELIGIBLE"),
            verdict("b", "ELIGIBLE"),
            verdict("c", "NOT_ELIGIBLE", near="only 5000 over"),
            verdict("d", "UNCERTAIN"),
            verdict("e", "NEEDS_INFO"),
        ]
    )
    assert [v.scheme_id for v in ranked] == ["b", "e", "c", "a", "d"]


def test_income_answers_in_lakh_and_hindi() -> None:
    assert parse_answer("annual_family_income_inr", "my family earns 3 lakh") == 300000
    assert parse_answer("annual_family_income_inr", "₹3,50,000") == 350000
    assert parse_answer("annual_family_income_inr", "3.5 लाख") == 350000
    assert parse_answer("annual_family_income_inr", "3 lakh 50 thousand") == 350000
    assert parse_answer("annual_family_income_inr", "३ लाख") == 300000
    assert parse_answer("age", "I am young") is None


def test_yes_no_answers_in_english_and_hindi() -> None:
    assert parse_answer("institution_recognized", "yes") is True
    assert parse_answer("institution_recognized", "haan") is True
    assert parse_answer("institution_recognized", "हाँ") is True
    assert parse_answer("availing_other_scholarship", "nahi") is False
    assert parse_answer("availing_other_scholarship", "नहीं है") is False
    assert parse_answer("availing_other_scholarship", "maybe") is None


def test_choice_answers_understand_everyday_words() -> None:
    assert parse_answer("class_level", "I do B.Tech") == "ug"
    assert parse_answer("class_level", "doing post graduation") == "pg"
    assert parse_answer("study_mode", "distance mode") == "distance"
    assert parse_answer("category", "general") == "GEN"
    assert parse_answer("gender", "woman") == "female"
    assert parse_answer("state_of_domicile", " West Bengal ") == "West Bengal"


def test_scheme_list_shows_the_library_without_faqs() -> None:
    response = client.get("/api/v1/schemes")
    assert response.status_code == 200
    ids = [item["scheme_id"] for item in response.json()]
    assert len(ids) == 6
    assert "csss_college_university_guidelines" in ids
    assert "csss_2025_26_faq" not in ids
    assert "minority_scholarship_faq" not in ids
    assert all(item["name"] and item["official_url"] for item in response.json())


def test_unknown_scheme_is_not_found() -> None:
    assert client.get("/api/v1/schemes/nope").status_code == 404
    reply = client.post(
        "/api/v1/eligibility/evaluate", json={"profile": {}, "scheme_ids": ["nope"]}
    )
    assert reply.status_code == 404


def test_evaluate_ranks_schemes_and_fills_their_names(tmp_path: Path, monkeypatch) -> None:
    for scheme_id, limit in [("csss_college_university_guidelines", 250000), ("pms_st", 600000)]:
        data = _income_rules(scheme_id, limit).model_dump(mode="json")
        (tmp_path / f"{scheme_id}.json").write_text(json.dumps(data), encoding="utf-8")
    monkeypatch.setattr(eligibility, "RULES_DIR", tmp_path)

    reply = client.post(
        "/api/v1/eligibility/evaluate", json={"profile": {"annual_family_income_inr": 500000}}
    )
    verdicts = reply.json()["verdicts"]
    assert [(v["scheme_id"], v["verdict"]) for v in verdicts] == [
        ("pms_st", "ELIGIBLE"),
        ("csss_college_university_guidelines", "NOT_ELIGIBLE"),
    ]
    assert verdicts[0]["scheme_name"]
    assert verdicts[1]["near_miss"]
