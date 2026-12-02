import json
from pathlib import Path
from typing import Any

from app.services.rule_metrics import score_extraction


def _gold_rules() -> list[dict[str, Any]]:
    gold_file = Path(__file__).resolve().parents[2] / "data" / "gold" / "csss.json"
    return json.loads(gold_file.read_text(encoding="utf-8"))["rules"]["items"]


def test_perfect_copy_scores_full_marks() -> None:
    gold = _gold_rules()
    score = score_extraction(gold, gold)
    assert score["exact"] == 6
    assert score["recall"] == 1.0
    assert score["precision"] == 1.0


def test_first_qwen_run_scores_four_of_six() -> None:
    predicted = [
        {"field": "class_12_above_80th_percentile", "op": "eq", "value": "true"},
        {"field": "study_mode", "op": "not_in", "value": "distance, correspondence"},
        {"field": "institution_recognized", "op": "eq", "value": "true"},
        {"field": "availing_other_scholarship", "op": "eq", "value": "false"},
        {"field": "annual_family_income_inr", "op": "lte", "value": "450000"},
    ]
    score = score_extraction(_gold_rules(), predicted)
    assert score["exact"] == 4
    assert score["fields_found"] == 5
    assert score["recall"] == 4 / 6
    assert score["precision"] == 4 / 5
