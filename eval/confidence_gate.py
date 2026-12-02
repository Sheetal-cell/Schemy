"""Fail-closed retrieval confidence gate; thresholds are calibrated by eval/calibrate_confidence.py."""
from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass


@dataclass(frozen=True)
class ConfidenceThresholds:
    min_rerank_score: float = 0.20
    min_score_margin: float = 0.025


class ConfidenceGate:
    """Require a strong top hit and separation from the runner-up.

    Missing/non-finite scores fail closed. Scores are cross-encoder logits and
    must be calibrated against the repository's answerable/unanswerable set.
    """

    def __init__(self, thresholds: ConfidenceThresholds | None = None) -> None:
        self.thresholds = thresholds or ConfidenceThresholds()

    def check(self, hits: Sequence[dict[str, object]], lang: str = "en") -> bool:
        del lang
        if not hits:
            return False
        try:
            scores = [float(hit["rerank_score"]) for hit in hits[:2]]
        except (KeyError, TypeError, ValueError):
            return False
        if any(not (-1e6 < score < 1e6) for score in scores):
            return False
        if scores[0] < self.thresholds.min_rerank_score:
            return False
        return len(scores) == 1 or scores[0] - scores[1] >= self.thresholds.min_score_margin
