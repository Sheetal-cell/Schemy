"""Evaluate Roman-Hindi CSSS profiles separately from English cases."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.services.rule_engine import SchemeRules, evaluate_scheme  # noqa: E402


def main() -> None:
    rules_data = json.loads((ROOT / "data" / "gold" / "csss.json").read_text(encoding="utf-8"))
    # This fixture evaluation deliberately exercises the rule logic. It does not
    # activate the real-world CSSS rules in the product: source verification remains false.
    rules = SchemeRules.model_validate({**rules_data, "verified": True})
    cases = [
        json.loads(line)
        for line in (ROOT / "data" / "eval" / "cases" / "verdict_roman_hi.jsonl").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    correct = sum(evaluate_scheme(rules, case["profile"]) == case["expected"] for case in cases)
    report = {"language": "hi-Latn", "cases": len(cases), "correct": correct, "accuracy": correct / len(cases) if cases else 0.0}
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if report["accuracy"] != 1.0:
        raise SystemExit("Roman-Hindi rule evaluation did not reach 100%")


if __name__ == "__main__":
    main()
