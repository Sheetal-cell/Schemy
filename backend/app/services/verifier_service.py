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
        question: str = "",
        passages: list[dict[str, Any]] | None = None,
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

        for citation in citations:
            quote = citation.get("quote")
            if quote is not None:
                words = str(quote).split()
                if len(words) > 25:
                    return VerificationResult(
                        passed=False,
                        reason="CITED_QUOTE_TOO_LONG",
                    )
                page_text = citation.get("page_text")
                if page_text is not None:
                    normalized_quote = _normalize_quote(str(quote))
                    normalized_page = _normalize_quote(str(page_text))
                    if normalized_quote not in normalized_page:
                        return VerificationResult(
                            passed=False,
                            reason="CITED_QUOTE_NOT_ON_PAGE",
                        )

        evidence = passages if passages is not None else citations
        if question and evidence and not _excerpt_answers_question(question, evidence):
            return VerificationResult(
                passed=False,
                reason="EXCERPT_DOES_NOT_ANSWER_QUESTION",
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


def _normalize_quote(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().casefold()


STOPWORDS = {
    "a",
    "an",
    "and",
    "are",
    "is",
    "of",
    "the",
    "to",
    "what",
    "what's",
    "which",
    "with",
    "for",
    "from",
    "in",
    "on",
    "about",
    "can",
    "does",
    "do",
    "i",
    "my",
    "the",
}


def _terms(text: str) -> set[str]:
    words = re.findall(r"[a-zA-Z0-9]+", text.casefold())
    return {word for word in words if len(word) >= 3 and word not in STOPWORDS}


def _excerpt_answers_question(question: str, evidence: list[dict[str, Any]]) -> bool:
    income_topic = any(
        marker in question.casefold()
        for marker in (
            "income",
            "cutoff",
            "ceiling",
            "limit",
            "आय",
            "सीमा",
            "कितनी",
        )
    )
    for item in evidence:
        text = str(
            item.get("text")
            or item.get("quote")
            or item.get("page_text")
            or ""
        )
        if income_topic:
            has_income = any(
                marker in text.casefold()
                for marker in (
                    "income",
                    "cutoff",
                    "ceiling",
                    "limit",
                    "eligible",
                    "eligibility",
                    "आय",
                    "सीमा",
                    "रुपये",
                    "रुपए",
                    "₹",
                )
            )
            if has_income:
                return True
            continue

        topic_terms = _terms(question)
        if not topic_terms:
            return True
        passage_terms = _terms(text)
        overlap = topic_terms.intersection(passage_terms)
        if overlap:
            return True
    return False
