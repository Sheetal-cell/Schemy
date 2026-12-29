import pytest
import json
from pathlib import Path

from app.services.verifier_service import VerifierService


@pytest.mark.parametrize(
    ("answer_text", "citations", "verdicts", "passed"),
    [
        (
            "The family income limit is 250000 INR [1].",
            [{"citation_id": "c1"}],
            [{"conditions": [{"limit": 250000}]}],
            True,
        ),
        (
            "This claim is supported [9].",
            [{"citation_id": "c1"}],
            [],
            False,
        ),
        (
            "The limit is 999999 INR [1].",
            [{"citation_id": "c1"}],
            [{"conditions": [{"limit": 250000}]}],
            False,
        ),
    ],
)
def test_verifier_checks_markers_and_engine_numbers(
    answer_text,
    citations,
    verdicts,
    passed,
):
    result = VerifierService().verify(answer_text, citations, verdicts)

    assert result.passed is passed


def test_verifier_rejects_quote_over_25_words():
    quote = " ".join(["word"] * 26)
    result = VerifierService().verify(
        "The income limit applies [1].",
        [{"citation_id": "c1", "quote": quote}],
        [{"conditions": [{"limit": 250000}]}],
    )

    assert result.passed is False
    assert result.reason == "CITED_QUOTE_TOO_LONG"


def test_verifier_rejects_quote_not_verbatim_on_page():
    result = VerifierService().verify(
        "The income limit applies [1].",
        [{
            "citation_id": "c1",
            "quote": "Income limit is 250000",
            "page_text": "Required documents include an income certificate.",
        }],
        [{"conditions": [{"limit": 250000}]}],
    )

    assert result.passed is False
    assert result.reason == "CITED_QUOTE_NOT_ON_PAGE"


def test_verifier_rejects_nearby_topic_passage():
    result = VerifierService().verify(
        "The required documents include an income certificate [1].",
        [{"citation_id": "c1",         "text": "Required documents include a domicile certificate."}],
        [{"conditions": [{"limit": 250000}]}],
        question="What is the annual family income limit?",
    )

    assert result.passed is False
    assert result.reason == "EXCERPT_DOES_NOT_ANSWER_QUESTION"


def test_verifier_accepts_answerable_passage():
    result = VerifierService().verify(
        "The annual family income limit is 250000 INR [1].",
        [{
            "citation_id": "c1",
            "text": "Students with gross family income up to 250000 INR are eligible.",
        }],
        [{"conditions": [{"limit": 250000}]}],
        question="What is the annual family income limit?",
    )

    assert result.passed is True


def test_full_negative_verifier_set_refuses_nearby_topics():
    negative_path = (
        Path(__file__).resolve().parents[2]
        / "data"
        / "eval"
        / "cases"
        / "verifier_negative.jsonl"
    )
    cases = [
        json.loads(line)
        for line in negative_path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]

    verifier = VerifierService()
    refused = 0
    for case in cases:
        result = verifier.verify(
            case["answer"],
            [{"citation_id": "c1", "text": case["passage"]}],
            [{"conditions": [{"limit": 250000}, {"limit": 450000}]}],
            question=case["question"],
            passages=[{"text": case["passage"]}],
        )
        if not result.passed:
            refused += 1

    assert len(cases) == 10
    assert refused / len(cases) >= 0.90
