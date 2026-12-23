from app.services.rule_engine import Condition, RuleGroup, SchemeRules, evaluate_scheme


def test_verified_income_rule_eligible() -> None:
    rules = SchemeRules(
        scheme_id="demo",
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
                )
            ],
        ),
    )
    assert evaluate_scheme(rules, {"annual_family_income_inr": 200000}) == "ELIGIBLE"


def test_unverified_rules_are_uncertain() -> None:
    rules = SchemeRules(
        scheme_id="demo",
        academic_year="2026-27",
        verified=False,
        rules=RuleGroup(logic="ALL", items=[]),
    )
    assert evaluate_scheme(rules, {}) == "UNCERTAIN"


def test_missing_profile_field_needs_info() -> None:
    rules = SchemeRules(
        scheme_id="demo",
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
                )
            ],
        ),
    )
    assert evaluate_scheme(rules, {}) == "NEEDS_INFO"


def test_income_too_high_is_not_eligible() -> None:
    rules = SchemeRules(
        scheme_id="demo",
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
                )
            ],
        ),
    )
    assert evaluate_scheme(rules, {"annual_family_income_inr": 500000}) == "NOT_ELIGIBLE"


def test_check_conditions_says_which_box_failed() -> None:
    from app.services.rule_engine import check_conditions

    rules = SchemeRules(
        scheme_id="demo",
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
    profile = {"annual_family_income_inr": 500000, "class_level": "ug"}

    results = check_conditions(rules, profile)

    assert [(r.condition_id, r.status) for r in results] == [
        ("income", "FAIL"),
        ("level", "PASS"),
    ]


def test_failed_box_reports_how_far_off() -> None:
    from app.services.rule_engine import check_conditions

    rules = SchemeRules(
        scheme_id="demo",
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
            ],
        ),
    )
    results = check_conditions(rules, {"annual_family_income_inr": 500000})
    assert results[0].status == "FAIL"
    assert results[0].user_value == 500000
    assert results[0].required == "<= 250000"
    assert results[0].margin == 250000


def _income_rules(verified: bool) -> SchemeRules:
    return SchemeRules(
        scheme_id="demo",
        academic_year="2026-27",
        verified=verified,
        required_documents=["Income certificate"],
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


def test_verdict_lists_missing_answers_when_it_needs_info() -> None:
    from app.services.rule_engine import build_verdict

    report = build_verdict(_income_rules(True), {"class_level": "ug"})
    assert report.verdict == "NEEDS_INFO"
    assert report.missing_slots == ["annual_family_income_inr"]
    assert report.required_documents == ["Income certificate"]
    assert report.rules_verified is True
    assert report.conditions[0].status == "UNKNOWN"


def test_verdict_does_not_ask_questions_when_already_not_eligible() -> None:
    from app.services.rule_engine import build_verdict

    report = build_verdict(_income_rules(True), {"annual_family_income_inr": 500000})
    assert report.verdict == "NOT_ELIGIBLE"
    assert report.missing_slots == []


def test_unverified_rules_give_no_stickers() -> None:
    from app.services.rule_engine import build_verdict

    report = build_verdict(_income_rules(False), {"annual_family_income_inr": 100000})
    assert report.verdict == "UNCERTAIN"
    assert report.conditions == []
    assert report.rules_verified is False


def test_yes_no_rule_works() -> None:
    rules = SchemeRules(
        scheme_id="demo",
        academic_year="2026-27",
        verified=True,
        rules=RuleGroup(
            logic="ALL",
            items=[
                Condition(
                    id="other_scholarship",
                    field="availing_other_scholarship",
                    op="eq",
                    value=False,
                    source_chunk_id="demo-p1",
                ),
            ],
        ),
    )
    assert evaluate_scheme(rules, {"availing_other_scholarship": False}) == "ELIGIBLE"
    assert evaluate_scheme(rules, {"availing_other_scholarship": True}) == "NOT_ELIGIBLE"
    assert evaluate_scheme(rules, {}) == "NEEDS_INFO"


def test_real_csss_checklist_with_pretend_families() -> None:
    import json
    from pathlib import Path

    gold_file = Path(__file__).resolve().parents[2] / "data" / "gold" / "csss.json"
    data = json.loads(gold_file.read_text(encoding="utf-8"))
    rules = SchemeRules.model_validate({**data, "verified": True})

    good_family = {
        "class_12_above_80th_percentile": True,
        "class_level": "ug",
        "study_mode": "regular",
        "institution_recognized": True,
        "availing_other_scholarship": False,
        "annual_family_income_inr": 400000,
    }
    assert evaluate_scheme(rules, good_family) == "ELIGIBLE"
    assert (
        evaluate_scheme(rules, {**good_family, "annual_family_income_inr": 500000})
        == "NOT_ELIGIBLE"
    )
    assert evaluate_scheme(rules, {**good_family, "study_mode": "distance"}) == "NOT_ELIGIBLE"
    assert evaluate_scheme(rules, {"class_level": "ug"}) == "NEEDS_INFO"

def test_report_shows_only_the_students_own_course() -> None:
    from pathlib import Path

    from app.services.rule_engine import build_verdict
    from app.services.rule_loader import load_schemes

    gold = Path(__file__).resolve().parents[2] / "data" / "gold"
    rules = next(s for s in load_schemes(gold) if s.scheme_id == "st_national_overseas")
    profile = {
        "category": "ST",
        "annual_family_income_inr": 500000,
        "course_type": "phd",
        "marks_percent": 60,
        "age": 36,
    }
    report = build_verdict(rules, profile, allow_unverified=True)
    assert [c.condition_id for c in report.conditions if c.status == "FAIL"] == ["phd_age"]
    assert report.near_miss is not None