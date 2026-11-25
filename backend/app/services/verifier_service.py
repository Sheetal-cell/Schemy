import re
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class VerificationResult:
    passed: bool
    reason: str | None = None


class VerifierService:
    def verify(
        self,
        answer_text: str,
        citations: list[dict[str, Any]],
        verdicts: list[dict[str, Any]],
    ) -> VerificationResult:
        citation_ids = {
            str(citation.get("citation_id"))
            for citation in citations
            if citation.get("citation_id") is not None
        }
        markers = set(re.findall(r"\[(\d+)\]", answer_text))
        for marker in markers:
            if f"c{marker}" not in citation_ids:
                return VerificationResult(
                    passed=False,
                    reason=f"UNKNOWN_CITATION_MARKER_[{marker}]",
                )

        allowed_numbers = _flatten_numbers(verdicts)
        answer_numbers = set(re.findall(r"(?<![\w])[-+]?\d+(?:\.\d+)?(?![\w])", answer_text))
        answer_numbers -= markers
        for answer_number in answer_numbers:
            if not _number_matches(answer_number, allowed_numbers):
                return VerificationResult(
                    passed=False,
                    reason=f"UNVERIFIED_NUMBER_{answer_number}",
                )

        return VerificationResult(passed=True)


def _flatten_numbers(value: Any) -> set[str]:
    numbers: set[str] = set()
    if isinstance(value, bool):
        return numbers
    if isinstance(value, (int, float)):
        numbers.add(str(value))
        if isinstance(value, float) and value.is_integer():
            numbers.add(str(int(value)))
        return numbers
    if isinstance(value, dict):
        for nested in value.values():
            numbers.update(_flatten_numbers(nested))
        return numbers
    if isinstance(value, list):
        for nested in value:
            numbers.update(_flatten_numbers(nested))
        return numbers
    if isinstance(value, str):
        for number in re.findall(r"[-+]?\d+(?:\.\d+)?", value):
            numbers.add(number)
    return numbers


def _number_matches(answer_number: str, allowed_numbers: set[str]) -> bool:
    try:
        numeric_answer = float(answer_number)
    except ValueError:
        return False
    for allowed_number in allowed_numbers:
        try:
            if float(allowed_number) == numeric_answer:
                return True
        except ValueError:
            continue
    return False
