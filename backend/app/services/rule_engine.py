"""Small deterministic rule-engine foundation. Only verified rules may be evaluated."""
from __future__ import annotations
from typing import Any, Literal
from pydantic import BaseModel, Field

FieldName = Literal["annual_family_income_inr", "category", "gender", "state_of_domicile", "class_level", "course_type", "marks_percent", "institution_type", "disability", "age", "class_12_above_80th_percentile" , "study_mode" , "institution_recognized" , "availing_other_scholarship"]
Operator = Literal["lte", "lt", "gte", "gt", "eq", "in", "not_in"]

class Condition(BaseModel):
    id: str
    field: FieldName
    op: Operator
    value: float | str | bool | list[str]
    source_chunk_id: str

class RuleGroup(BaseModel):
    logic: Literal["ALL", "ANY"]
    items: list[Condition | RuleGroup] = Field(default_factory=list)

class SchemeRules(BaseModel):
    scheme_id: str
    academic_year: str
    rules: RuleGroup
    required_documents: list[str] = Field(default_factory=list)
    verified: bool = False

def _condition_result(condition: Condition, profile: dict[str, Any]) -> bool | None:
    actual = profile.get(condition.field)
    if actual is None:
        return None
    expected = condition.value
    try:
        return {
            "lte": lambda: actual <= expected, "lt": lambda: actual < expected,
            "gte": lambda: actual >= expected, "gt": lambda: actual > expected,
            "eq": lambda: actual == expected, "in": lambda: actual in expected,
            "not_in": lambda: actual not in expected,
        }[condition.op]()
    except (TypeError, KeyError):
        return None

def evaluate_group(group: RuleGroup, profile: dict[str, Any]) -> bool | None:
    results = [evaluate_group(item, profile) if isinstance(item, RuleGroup) else _condition_result(item, profile) for item in group.items]
    if group.logic == "ALL":
        if False in results: return False
        return None if None in results else True
    if True in results: return True
    return None if None in results else False

def evaluate_scheme(rules: SchemeRules, profile: dict[str, Any]) -> Literal["ELIGIBLE", "NOT_ELIGIBLE", "NEEDS_INFO", "UNCERTAIN"]:
    if not rules.verified:
        return "UNCERTAIN"
    result = evaluate_group(rules.rules, profile)
    return "NEEDS_INFO" if result is None else ("ELIGIBLE" if result else "NOT_ELIGIBLE")


class ConditionResult(BaseModel):
    condition_id: str
    status: Literal["PASS", "FAIL", "UNKNOWN"]
    user_value: float | str | bool | None = None
    required: str
    margin: float | None = None


SYMBOLS = {"lte": "<=", "lt": "<", "gte": ">=", "gt": ">", "eq": "==", "in": "in", "not_in": "not in"}


def _pretty(value: Any) -> Any:
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def _flatten(group: RuleGroup) -> list[Condition]:
    conditions: list[Condition] = []
    for item in group.items:
        if isinstance(item, RuleGroup):
            conditions.extend(_flatten(item))
        else:
            conditions.append(item)
    return conditions


def _margin(condition: Condition, actual: Any) -> float | None:
    if condition.op not in ("lte", "lt", "gte", "gt"):
        return None
    if not isinstance(actual, (int, float)) or not isinstance(condition.value, (int, float)):
        return None
    if condition.op in ("lte", "lt"):
        return float(actual - condition.value)
    return float(condition.value - actual)


def check_conditions(rules: SchemeRules, profile: dict[str, Any]) -> list[ConditionResult]:
    results: list[ConditionResult] = []
    for condition in _flatten(rules.rules):
        actual = profile.get(condition.field)
        outcome = _condition_result(condition, profile)
        status = "UNKNOWN" if outcome is None else ("PASS" if outcome else "FAIL")
        margin = _margin(condition, actual) if status == "FAIL" else None
        results.append(ConditionResult(
            condition_id=condition.id,
            status=status,
            user_value=actual,
            required=f"{SYMBOLS[condition.op]} {_pretty(condition.value)}",
            margin=margin,
        ))
    return results
class SchemeVerdict(BaseModel):
    scheme_id: str
    verdict: Literal["ELIGIBLE", "NOT_ELIGIBLE", "NEEDS_INFO", "UNCERTAIN"]
    conditions: list[ConditionResult] = Field(default_factory=list)
    missing_slots: list[str] = Field(default_factory=list)
    required_documents: list[str] = Field(default_factory=list)
    rules_verified: bool


def build_verdict(rules: SchemeRules, profile: dict[str, Any]) -> SchemeVerdict:
    verdict = evaluate_scheme(rules, profile)
    if not rules.verified:
        return SchemeVerdict(scheme_id=rules.scheme_id, verdict=verdict, rules_verified=False)
    missing: list[str] = []
    if verdict == "NEEDS_INFO":
        missing = sorted({c.field for c in _flatten(rules.rules) if profile.get(c.field) is None})
    return SchemeVerdict(
        scheme_id=rules.scheme_id,
        verdict=verdict,
        conditions=check_conditions(rules, profile),
        missing_slots=missing,
        required_documents=rules.required_documents,
        rules_verified=True,
    )