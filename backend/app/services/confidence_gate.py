"""Fail-closed retrieval confidence gate.

The default threshold is a conservative provisional setting. Calibrate it with
measured pinned-reranker scores using eval/calibrate_confidence.py before release.
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass


@dataclass(frozen=True)
class ConfidenceThresholds:
    min_rerank_score: float = 0.20
    min_score_margin: float = 0.025


class ConfidenceGate:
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
        if any(not math.isfinite(score) for score in scores):
            return False
        if scores[0] < self.thresholds.min_rerank_score:
            return False
        return len(scores) == 1 or scores[0] - scores[1] >= self.thresholds.min_score_margin
