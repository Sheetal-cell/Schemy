import json
from pathlib import Path
from typing import Any

from app.services.rule_engine import SchemeRules
from app.services.verdict_metrics import verdict_accuracy

ROOT = Path(__file__).resolve().parents[2]


def _gold_rules() -> SchemeRules:
    data = json.loads((ROOT / "data" / "gold" / "csss.json").read_text(encoding="utf-8"))
    return SchemeRules.model_validate(data)


def _cases() -> list[dict[str, Any]]:
    path = ROOT / "data" / "eval" / "cases" / "verdict.jsonl"
    return [
        json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()
    ]


def test_gold_rules_get_every_pretend_family_right() -> None:
    score = verdict_accuracy(_gold_rules(), _cases())
    assert score["total"] == 12
    assert score["wrong"] == []
    assert score["accuracy"] == 1.0


def test_a_missing_rule_is_caught() -> None:
    rules = _gold_rules()
    kept = [c for c in rules.rules.items if c.id != "degree_course_not_diploma"]
    without_level = rules.model_copy(
        update={"rules": rules.rules.model_copy(update={"items": kept})}
    )
    score = verdict_accuracy(without_level, _cases())
    assert score["wrong"] == ["V10"]
