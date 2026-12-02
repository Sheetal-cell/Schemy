from app.services.rule_engine import Condition, RuleEngine, RuleGroup, SchemeRules


def _draft() -> SchemeRules:
    return SchemeRules(
        scheme_id="uploaded",
        academic_year="2026-27",
        verified=False,
        rules=RuleGroup(
            logic="ALL",
            items=[
                Condition(
                    id="income",
                    field="annual_family_income_inr",
                    op="lte",
                    value=250000,
                    source_chunk_id="up-p1",
                ),
            ],
        ),
    )


def test_draft_rules_give_uncertain_by_default() -> None:
    verdict = RuleEngine().evaluate({"annual_family_income_inr": 100000}, [_draft()])[0]
    assert verdict.verdict == "UNCERTAIN"
    assert verdict.conditions == []


def test_draft_rules_can_give_a_labelled_provisional_verdict() -> None:
    verdict = RuleEngine().evaluate(
        {"annual_family_income_inr": 100000}, [_draft()], allow_unverified=True
    )[0]
    assert verdict.verdict == "ELIGIBLE"
    assert verdict.rules_verified is False
    assert verdict.conditions[0].status == "PASS"


def test_provisional_verdict_still_asks_for_missing_answers() -> None:
    verdict = RuleEngine().evaluate({}, [_draft()], allow_unverified=True)[0]
    assert verdict.verdict == "NEEDS_INFO"
    assert verdict.missing_slots == ["annual_family_income_inr"]
