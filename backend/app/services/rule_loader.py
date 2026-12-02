import json
from pathlib import Path

from app.services.rule_engine import SchemeRules, _flatten

NUMBER_OPERATORS = ("lte", "lt", "gte", "gt")


def find_rule_problems(rules: SchemeRules) -> list[str]:
    problems: list[str] = []
    for condition in _flatten(rules.rules):
        value = condition.value
        if condition.op in NUMBER_OPERATORS:
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                problems.append(f"{condition.id}: {condition.op} needs a number but got {value!r}")
        elif condition.op in ("in", "not_in"):
            if not isinstance(value, list):
                problems.append(f"{condition.id}: {condition.op} needs a list but got {value!r}")
        elif isinstance(value, list):
            problems.append(f"{condition.id}: {condition.op} needs a single value but got a list")
    return problems


def load_schemes(folder: Path) -> list[SchemeRules]:
    schemes: list[SchemeRules] = []
    for path in sorted(folder.glob("*.json")):
        rules = SchemeRules.model_validate(json.loads(path.read_text(encoding="utf-8")))
        problems = find_rule_problems(rules)
        if problems:
            raise ValueError(f"{path.name}: " + "; ".join(problems))
        schemes.append(rules)
    return schemes
