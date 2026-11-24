from app.services.rule_engine import Condition, RuleGroup, SchemeRules, evaluate_scheme

def test_verified_income_rule_eligible() -> None:
    rules = SchemeRules(scheme_id="demo", academic_year="2026-27", verified=True, rules=RuleGroup(logic="ALL", items=[Condition(id="income", field="annual_family_income_inr", op="lte", value=250000, source_chunk_id="demo-p1")]))
    assert evaluate_scheme(rules, {"annual_family_income_inr": 200000}) == "ELIGIBLE"

def test_unverified_rules_are_uncertain() -> None:
    rules = SchemeRules(scheme_id="demo", academic_year="2026-27", verified=False, rules=RuleGroup(logic="ALL", items=[]))
    assert evaluate_scheme(rules, {}) == "UNCERTAIN"

def test_missing_profile_field_needs_info() -> None:
    rules = SchemeRules(scheme_id="demo", academic_year="2026-27", verified=True, rules=RuleGroup(logic="ALL", items=[Condition(id="income", field="annual_family_income_inr", op="lte", value=250000, source_chunk_id="demo-p1")]))
    assert evaluate_scheme(rules, {}) == "NEEDS_INFO"
def test_income_too_high_is_not_eligible() -> None:
    rules = SchemeRules(
        scheme_id="demo", academic_year="2026-27", verified=True,
        rules=RuleGroup(logic="ALL", items=[
            Condition(id="income", field="annual_family_income_inr", op="lte",
                      value=250000, source_chunk_id="demo-p1")
        ]),
    )
    assert evaluate_scheme(rules, {"annual_family_income_inr": 500000}) == "NOT_ELIGIBLE"