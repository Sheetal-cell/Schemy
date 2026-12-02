import json
from pathlib import Path

import pytest

from app.services.rule_engine import Condition, RuleEngine, RuleGroup, SchemeRules
from app.services.rule_loader import find_rule_problems, load_schemes


def _rules(scheme_id: str, income_limit: float | str, verified: bool = True) -> SchemeRules:
    return SchemeRules(
        scheme_id=scheme_id,
        academic_year="2026-27",
        verified=verified,
        rules=RuleGroup(
            logic="ALL",
            items=[
                Condition(
                    id="income",
                    field="annual_family_income_inr",
                    op="lte",
                    value=income_limit,
                    source_chunk_id="demo-p1",
                ),
            ],
        ),
    )


def test_engine_judges_every_scheme() -> None:
    schemes = [_rules("a", 250000), _rules("b", 600000)]
    verdicts = RuleEngine().evaluate({"annual_family_income_inr": 500000}, schemes)
    assert [(v.scheme_id, v.verdict) for v in verdicts] == [
        ("a", "NOT_ELIGIBLE"),
        ("b", "ELIGIBLE"),
    ]


def test_engine_keeps_unverified_schemes_uncertain() -> None:
    verdicts = RuleEngine().evaluate(
        {"annual_family_income_inr": 100000}, [_rules("a", 250000, verified=False)]
    )
    assert verdicts[0].verdict == "UNCERTAIN"


def test_any_group_needs_only_one_tick() -> None:
    rules = SchemeRules(
        scheme_id="either",
        academic_year="2026-27",
        verified=True,
        rules=RuleGroup(
            logic="ANY",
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
    profile = {"annual_family_income_inr": 500000, "class_level": "ug"}
    assert RuleEngine().evaluate(profile, [rules])[0].verdict == "ELIGIBLE"


def test_good_rules_have_no_problems() -> None:
    assert find_rule_problems(_rules("a", 250000)) == []


def test_number_rule_with_text_value_is_a_problem() -> None:
    problems = find_rule_problems(_rules("a", "lots"))
    assert len(problems) == 1
    assert "income" in problems[0]


def test_load_schemes_reads_files_and_refuses_bad_rules(tmp_path: Path) -> None:
    good = _rules("good", 250000).model_dump(mode="json")
    (tmp_path / "good.json").write_text(json.dumps(good), encoding="utf-8")
    assert [s.scheme_id for s in load_schemes(tmp_path)] == ["good"]

    bad = _rules("bad", "lots").model_dump(mode="json")
    (tmp_path / "bad.json").write_text(json.dumps(bad), encoding="utf-8")
    with pytest.raises(ValueError, match="bad.json"):
        load_schemes(tmp_path)
