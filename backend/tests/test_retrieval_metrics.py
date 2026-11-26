from app.services.retrieval_metrics import (
    mean_reciprocal_rank,
    recall_at_k,
    reciprocal_rank,
)


def test_recall_at_k():
    assert recall_at_k({"a", "b"}, ["x", "b", "a"], 2) == 0.5


def test_reciprocal_rank():
    assert reciprocal_rank({"b"}, ["a", "b", "c"]) == 0.5
    assert reciprocal_rank({"missing"}, ["a", "b"]) == 0.0


def test_mean_reciprocal_rank():
    assert mean_reciprocal_rank([{"a"}, {"b"}], [["a", "b"], ["x", "b"]]) == 0.75


def test_empty_relevance_and_empty_suite():
    assert recall_at_k(set(), ["a"], 3) == 0.0
    assert mean_reciprocal_rank([], []) == 0.0


def test_invalid_k_and_mismatched_eval_lengths():
    try:
        recall_at_k({"a"}, ["a"], 0)
    except ValueError:
        pass
    else:
        raise AssertionError("Expected invalid k to fail")

    try:
        mean_reciprocal_rank([{"a"}], [])
    except ValueError:
        pass
    else:
        raise AssertionError("Expected mismatched lengths to fail")
