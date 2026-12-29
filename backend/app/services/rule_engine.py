"""Small deterministic rule-engine foundation. Only verified rules may be evaluated."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

from app.schemas.eligibility import ConditionResult, SchemeVerdict

FieldName = Literal[
    "annual_family_income_inr",
    "category",
    "gender",
    "state_of_domicile",
    "class_level",
    "course_type",
    "marks_percent",
    "institution_type",
    "disability",
    "age",
    "class_12_above_80th_percentile",
    "study_mode",
    "institution_recognized",
    "availing_other_scholarship",
]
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
            "lte": lambda: actual <= expected,
            "lt": lambda: actual < expected,
            "gte": lambda: actual >= expected,
            "gt": lambda: actual > expected,
            "eq": lambda: actual == expected,
            "in": lambda: actual in expected,
            "not_in": lambda: actual not in expected,
        }[condition.op]()
    except (TypeError, KeyError):
        return None


def evaluate_group(group: RuleGroup, profile: dict[str, Any]) -> bool | None:
    results = [
        evaluate_group(item, profile)
        if isinstance(item, RuleGroup)
        else _condition_result(item, profile)
        for item in group.items
    ]
    if group.logic == "ALL":
        if False in results:
            return False
        return None if None in results else True
    if True in results:
        return True
    return None if None in results else False


def evaluate_scheme(
    rules: SchemeRules, profile: dict[str, Any]
) -> Literal["ELIGIBLE", "NOT_ELIGIBLE", "NEEDS_INFO", "UNCERTAIN"]:
    if not rules.verified:
        return "UNCERTAIN"
    result = evaluate_group(rules.rules, profile)
    return "NEEDS_INFO" if result is None else ("ELIGIBLE" if result else "NOT_ELIGIBLE")


SYMBOLS = {
    "lte": "<=",
    "lt": "<",
    "gte": ">=",
    "gt": ">",
    "eq": "==",
    "in": "in",
    "not_in": "not in",
}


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


def _as_list(item: Condition | RuleGroup, profile: dict[str, Any]) -> list[Condition]:
    return _relevant(item, profile) if isinstance(item, RuleGroup) else [item]


def _distance(item: Condition | RuleGroup, profile: dict[str, Any]) -> tuple[int, int]:
    failed = [c for c in _as_list(item, profile) if _condition_result(c, profile) is False]
    return (sum(_margin(c, profile.get(c.field)) is None for c in failed), len(failed))


def _relevant(group: RuleGroup, profile: dict[str, Any]) -> list[Condition]:
    items = group.items
    if group.logic == "ANY" and items:
        results = [
            evaluate_group(RuleGroup(logic="ALL", items=[item]), profile) for item in items
        ]
        wanted = True if True in results else (None if None in results else False)
        items = [item for item, result in zip(items, results) if result is wanted]
        if wanted is False:
            items = [min(items, key=lambda item: _distance(item, profile))]
    return [c for item in items for c in _as_list(item, profile)]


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
    for condition in _relevant(rules.rules, profile):
        actual = profile.get(condition.field)
        outcome = _condition_result(condition, profile)
        status = "UNKNOWN" if outcome is None else ("PASS" if outcome else "FAIL")
        margin = _margin(condition, actual) if status == "FAIL" else None
        results.append(
            ConditionResult(
                condition_id=condition.id,
                label=condition.id,
                status=status,
                user_value=actual,
                required=f"{SYMBOLS[condition.op]} {_pretty(condition.value)}",
                margin=margin,
                source_chunk_id=condition.source_chunk_id,
            )
        )
    return results


def _near_miss_text(conditions: list[ConditionResult]) -> str | None:
    failed = [c for c in conditions if c.status == "FAIL"]
    if len(failed) != 1 or failed[0].margin is None:
        return None
    only = failed[0]
    return (
        f"Only one rule fails ({only.label}): it must be {only.required} "
        f"but is {_pretty(only.user_value)}, off by {_pretty(only.margin)}."
    )


def build_verdict(
    rules: SchemeRules, profile: dict[str, Any], allow_unverified: bool = False
) -> SchemeVerdict:
    working = rules.model_copy(update={"verified": True}) if allow_unverified else rules
    verdict = evaluate_scheme(working, profile)
    if not working.verified:
        return SchemeVerdict(scheme_id=rules.scheme_id, verdict=verdict, rules_verified=False)
    conditions = check_conditions(working, profile)
    missing: list[str] = []
    if verdict == "NEEDS_INFO":
        missing = sorted({c.field for c in _relevant(working.rules,profile) if profile.get(c.field) is None})
    near_miss = _near_miss_text(conditions) if verdict == "NOT_ELIGIBLE" else None
    return SchemeVerdict(
        scheme_id=rules.scheme_id,
        verdict=verdict,
        conditions=conditions,
        missing_slots=missing,
        required_documents=rules.required_documents,
        near_miss=near_miss,
        rules_verified=rules.verified,
    )


class RuleEngine:
    def evaluate(
        self,
        profile: dict[str, Any],
        schemes: list[SchemeRules],
        lang: str = "en",
        allow_unverified: bool = False,
    ) -> list[SchemeVerdict]:
        return [build_verdict(scheme, profile, allow_unverified) for scheme in schemes]
