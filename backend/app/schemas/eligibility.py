from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

Verdict = Literal["ELIGIBLE", "NOT_ELIGIBLE", "NEEDS_INFO", "UNCERTAIN"]
ConditionStatus = Literal["PASS", "FAIL", "UNKNOWN"]


class ConditionResult(BaseModel):
    condition_id: str
    label: str
    status: ConditionStatus
    user_value: float | str | bool | None = None
    required: str
    margin: float | None = None
    citation_id: str | None = None
    source_chunk_id: str | None = None


class SchemeVerdict(BaseModel):
    scheme_id: str
    scheme_name: str = ""
    authority: str = ""
    verdict: Verdict
    conditions: list[ConditionResult] = Field(default_factory=list)
    missing_slots: list[str] = Field(default_factory=list)
    required_documents: list[str] = Field(default_factory=list)
    near_miss: str | None = None
    rules_verified: bool
    rules_effective_from: date | None = None
    may_be_outdated: bool = False
    official_url: str = ""


class SlotQuestion(BaseModel):
    slot: str
    question: str
    input_type: Literal["number", "select", "boolean", "text"]
    options: list[str] | None = None
