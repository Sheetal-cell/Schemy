from datetime import date
from typing import Literal

from pydantic import BaseModel

from app.schemas.eligibility import SchemeVerdict
from app.schemas.profile import UserProfile


class EvaluateRequest(BaseModel):
    profile: UserProfile
    scheme_ids: list[str] | None = None


class EvaluateResponse(BaseModel):
    verdicts: list[SchemeVerdict]


class SchemeSummary(BaseModel):
    scheme_id: str
    name: str
    authority: str
    level: Literal["central", "state", "institution"]
    benefit_summary: str
    rules_verified: bool
    official_url: str
    source_status: str = "unknown"
    may_be_outdated: bool = False
    rules_effective_from: date | None = None


class RuleView(BaseModel):
    condition_id: str
    label: str
    field: str
    op: str
    value: str
    source_chunk_id: str | None = None


class SchemeDetail(SchemeSummary):
    rules: list[RuleView]
    required_documents: list[str]
    source_doc_id: str
