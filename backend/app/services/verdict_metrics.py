from typing import Any

from app.services.rule_engine import SchemeRules, evaluate_scheme


def verdict_accuracy(rules: SchemeRules, cases: list[dict[str, Any]]) -> dict[str, Any]:
    stamped = rules.model_copy(update={"verified": True})
    wrong = [
        case["case_id"]
        for case in cases
        if evaluate_scheme(stamped, case["profile"]) != case["expected"]
    ]
    total = len(cases)
    correct = total - len(wrong)
    return {
        "total": total,
        "correct": correct,
        "accuracy": correct / total if total else 0.0,
        "wrong": wrong,
    }
