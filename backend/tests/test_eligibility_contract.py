from app.schemas.eligibility import ConditionResult, SchemeVerdict
from app.schemas.profile import UserProfile
from app.services.rule_engine import Condition, RuleEngine, RuleGroup, SchemeRules


def test_profile_has_the_csss_boxes() -> None:
    profile = UserProfile(
        study_mode="regular",
        institution_recognized=True,
        availing_other_scholarship=False,
        class_12_above_80th_percentile=True,
    )
    assert profile.study_mode == "regular"
    assert profile.class_12_above_80th_percentile is True


def test_report_card_has_every_field_the_blueprint_promises() -> None:
    promised = {
        "scheme_id",
        "scheme_name",
        "authority",
        "verdict",
        "conditions",
        "missing_slots",
        "required_documents",
        "near_miss",
        "rules_verified",
        "rules_effective_from",
        "official_url",
    }
    assert promised <= set(SchemeVerdict.model_fields)


def test_sticker_has_every_field_the_blueprint_promises() -> None:
    promised = {
        "condition_id",
        "label",
        "status",
        "user_value",
        "required",
        "margin",
        "citation_id",
    }
    assert promised <= set(ConditionResult.model_fields)


def test_engine_fills_label_and_source_chunk() -> None:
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
    sticker = RuleEngine().evaluate({"annual_family_income_inr": 500000}, [rules])[0].conditions[0]
    assert sticker.label == "income"
    assert sticker.source_chunk_id == "demo-p1"
    assert sticker.citation_id is None
