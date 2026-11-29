import pytest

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
