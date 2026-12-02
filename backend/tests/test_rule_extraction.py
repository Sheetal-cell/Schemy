import json
from types import SimpleNamespace

from app.services.rule_extraction import extract_rules

CHUNKS = [
    {
        "chunk_id": "doc:p2:c1",
        "text": (
            "iv. Not availing benefit of any other merit scholarship.\n"
            "v. Students with family income upto ₹ 4.5 lakh per annum are eligible."
        ),
    },
]


def _fake_chat(content: dict):
    def chat(**kwargs):
        return SimpleNamespace(message=SimpleNamespace(content=json.dumps(content)))

    return chat


def test_good_answer_becomes_a_draft_checklist() -> None:
    answer = {
        "conditions": [
            {
                "field": "annual_family_income_inr",
                "op": "lte",
                "value": "450000",
                "quote": "family income upto ₹ 4.5 lakh per annum",
            },
            {
                "field": "availing_other_scholarship",
                "op": "eq",
                "value": "false",
                "quote": "Not availing benefit of any other merit scholarship",
            },
        ]
    }
    result = extract_rules(CHUNKS, "demo", "2026-27", chat=_fake_chat(answer))
    items = result.rules.rules.items
    assert [(c.field, c.op, c.value, c.source_chunk_id) for c in items] == [
        ("annual_family_income_inr", "lte", 450000.0, "doc:p2:c1"),
        ("availing_other_scholarship", "eq", False, "doc:p2:c1"),
    ]
    assert result.rules.verified is False
    assert result.dropped == []


def test_made_up_quote_is_dropped_and_reported() -> None:
    answer = {
        "conditions": [
            {
                "field": "age",
                "op": "lte",
                "value": "25",
                "quote": "applicants must be under 25 years",
            },
        ]
    }
    result = extract_rules(CHUNKS, "demo", "2026-27", chat=_fake_chat(answer))
    assert result.rules.rules.items == []
    assert result.dropped[0]["field"] == "age"
    assert "quote" in result.dropped[0]["reason"]


def test_list_values_are_split() -> None:
    answer = {
        "conditions": [
            {
                "field": "class_level",
                "op": "in",
                "value": "ug, pg",
                "quote": "Not availing benefit of any other merit scholarship",
            },
        ]
    }
    result = extract_rules(CHUNKS, "demo", "2026-27", chat=_fake_chat(answer))
    assert result.rules.rules.items[0].value == ["ug", "pg"]


def test_number_rule_with_text_is_dropped() -> None:
    answer = {
        "conditions": [
            {
                "field": "annual_family_income_inr",
                "op": "lte",
                "value": "lots",
                "quote": "family income upto ₹ 4.5 lakh per annum",
            },
        ]
    }
    result = extract_rules(CHUNKS, "demo", "2026-27", chat=_fake_chat(answer))
    assert result.rules.rules.items == []
    assert "number" in result.dropped[0]["reason"]
