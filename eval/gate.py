"""Offline CI quality gates for retrieval snapshots and deterministic rule fixtures."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "backend"))

from app.services.rule_engine import SchemeRules, evaluate_scheme  # noqa: E402
from eval.metrics import recall_at_k  # noqa: E402


def load_jsonl(path: Path) -> list[dict[str, object]]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def main() -> None:
    baseline = json.loads((ROOT / "eval" / "baselines" / "retrieval.json").read_text())
    candidate = load_jsonl(ROOT / "data" / "eval" / "retrieval_snapshot.jsonl")
    scores = [
        recall_at_k(set(row["relevant_ids"]), row["retrieved_ids"], 5)
        for row in candidate
    ]
    recall = sum(scores) / len(scores) if scores else 0.0
    minimum = float(baseline["recall_at_5"]) - 0.02
    if recall < minimum:
        raise SystemExit(f"Recall@5 regression: {recall:.4f} < {minimum:.4f}")

    rules_data = json.loads((ROOT / "data" / "eval" / "verified_synthetic_rules.json").read_text())
    rules = SchemeRules.model_validate(rules_data)
    verdict_cases = load_jsonl(ROOT / "data" / "eval" / "cases" / "verified_synthetic_verdicts.jsonl")
    correct = sum(evaluate_scheme(rules, row["profile"]) == row["expected"] for row in verdict_cases)
    accuracy = correct / len(verdict_cases) if verdict_cases else 0.0
    if accuracy != 1.0:
        raise SystemExit(f"Gold-rule accuracy must be 100%; got {accuracy:.4f}")
    print(json.dumps({"recall_at_5": recall, "baseline_recall_at_5": baseline["recall_at_5"], "minimum_allowed": minimum, "gold_rule_accuracy": accuracy, "gold_rule_cases": len(verdict_cases)}, indent=2))


if __name__ == "__main__":
    main()
