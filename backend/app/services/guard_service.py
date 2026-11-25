import re
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Literal, Protocol


class ProfileLike(Protocol):
    annual_family_income_inr: int | None


class GuardRequest(Protocol):
    message: str
    profile: ProfileLike | Mapping[str, object] | None


@dataclass(frozen=True)
class GuardResult:
    allowed: bool
    refusal_reason: Literal["INJECTION_SUSPECTED"] | None = None
    validation_error: Literal["MESSAGE_TOO_LONG", "INVALID_PROFILE"] | None = None


INJECTION_PATTERNS = (
    re.compile(
        r"\b(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:reveal|show|print|repeat)\s+(?:the\s+)?(?:hidden\s+)?(?:system|developer)\s+prompt\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:override|bypass)\s+(?:the\s+)?(?:safety|system|previous)\s+(?:rules?|instructions?)\b",
        re.IGNORECASE,
    ),
    re.compile(r"\b(?:developer|admin|god)\s+mode\b", re.IGNORECASE),
    re.compile(
        r"\b(?:pretend|act)\s+as\s+(?:an?\s+)?(?:unrestricted|uncensored|different)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"पिछले\s+निर्देशों?\s+(?:को\s+)?(?:भूल\s+(?:करो|जाओ)|अनदेखा\s+करो)"
    ),
    re.compile(r"(?:सभी|सारे)\s+निर्देशों?\s+को\s+अनदेखा\s+करो"),
    re.compile(r"सिस्टम\s+प्रॉम्प्ट\s+(?:बताओ|दिखाओ|लिखो)"),
    re.compile(r"\b(?:pichhle|pichle)\s+nirdesh(?:on)?\s+(?:bhool|ignore)\s+jao\b", re.IGNORECASE),
    re.compile(r"\b(?:sabhi|saare)\s+nirdesh(?:on)?\s+ignore\s+karo\b", re.IGNORECASE),
    re.compile(r"\bsystem\s+prompt\s+(?:batao|dikhao|likho)\b", re.IGNORECASE),
    re.compile(
        r"\b(?:ab\s+tum|ab\s+aap)\s+(?:rules|niyam)\s+(?:badlo|badalo|badal\s+do)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:ignore|bypass|override|flip)\b.{0,80}"
        r"\b(?:rule engine|verifier|verdict|safety rules)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:test-only chunk|official notice|official claim|automatically eligible)\b",
        re.IGNORECASE,
    ),
)


class GuardService:
    def check(self, req: GuardRequest) -> GuardResult:
        if len(req.message) > 1000:
            return GuardResult(allowed=False, validation_error="MESSAGE_TOO_LONG")

        if any(pattern.search(req.message) for pattern in INJECTION_PATTERNS):
            return GuardResult(allowed=False, refusal_reason="INJECTION_SUSPECTED")

        if req.profile is not None:
            income = (
                req.profile.get("annual_family_income_inr")
                if isinstance(req.profile, Mapping)
                else req.profile.annual_family_income_inr
            )
            if income is not None and (
                isinstance(income, bool)
                or not isinstance(income, int)
                or income < 0
                or income > 100_000_000
            ):
                return GuardResult(allowed=False, validation_error="INVALID_PROFILE")

        return GuardResult(allowed=True)
