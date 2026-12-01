from app.services.confidence_gate import ConfidenceGate, ConfidenceThresholds


def test_confidence_gate_accepts_high_separated_rerank_score():
    gate = ConfidenceGate()
    assert gate.check([{"rerank_score": 0.82}, {"rerank_score": 0.51}])


def test_confidence_gate_rejects_unanswerable_low_score():
    gate = ConfidenceGate()
    assert not gate.check([{"rerank_score": 0.18}, {"rerank_score": 0.15}])


def test_confidence_gate_rejects_ambiguous_top_two():
    gate = ConfidenceGate()
    assert not gate.check([{"rerank_score": 0.7}, {"rerank_score": 0.69}])


def test_confidence_gate_fails_closed_without_scores_or_hits():
    gate = ConfidenceGate()
    assert not gate.check([])
    assert not gate.check([{"text": "no reranker score"}])


def test_confidence_gate_custom_calibrated_threshold():
    gate = ConfidenceGate(ConfidenceThresholds(min_rerank_score=0.5, min_score_margin=0.1))
    assert gate.check([{"rerank_score": 0.8}, {"rerank_score": 0.6}])
    assert not gate.check([{"rerank_score": 0.49}])
