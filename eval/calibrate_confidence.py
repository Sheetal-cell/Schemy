"""Calibrate a conservative reranker threshold from labelled JSONL scores.

Input rows: {"case_id": "...", "answerable": bool, "scores": [top1, top2]}.
The selected threshold maximizes answerable acceptance subject to zero
unanswerable acceptance on the supplied calibration set.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path


def calibrate(rows: list[dict[str, object]]) -> dict[str, object]:
    negatives = [float(r["scores"][0]) for r in rows if not r["answerable"] and r.get("scores")]
    positives = [float(r["scores"][0]) for r in rows if r["answerable"] and r.get("scores")]
    if not negatives or not positives:
        raise ValueError("Calibration requires both answerable and unanswerable examples")
    threshold = max(negatives) + 1e-9
    accepted = sum(score >= threshold for score in positives)
    return {
        "threshold": threshold,
        "answerable_cases": len(positives),
        "unanswerable_cases": len(negatives),
        "answerable_acceptance": accepted / len(positives),
        "unanswerable_acceptance": 0.0,
        "calibration_only": True,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    args = parser.parse_args()
    rows = [json.loads(line) for line in args.input.read_text(encoding="utf-8").splitlines() if line.strip()]
    print(json.dumps(calibrate(rows), indent=2))


if __name__ == "__main__":
    main()
