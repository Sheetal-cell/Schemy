from app.extraction_run import score


def test_same_rule_written_differently_still_counts():
    gold = [
        {"field": "age", "op": "lte", "value": 35},
        {"field": "category", "op": "in", "value": ["OBC", "EBC"]},
    ]
    predicted = [
        {"field": "age", "op": "lte", "value": 35.0},
        {"field": "category", "op": "in", "value": ["ebc", "obc"]},
        {"field": "gender", "op": "eq", "value": "female"},
    ]
    result = score(gold, predicted)
    assert result["correct"] == 2
    assert result["precision"] == 2 / 3
    assert result["recall"] == 1.0


def test_no_answers_scores_zero():
    result = score([{"field": "age", "op": "lte", "value": 35}], [])
    assert result["precision"] == 0.0
    assert result["recall"] == 0.0