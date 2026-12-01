"""Compare small/large model verdict runs using explicit provider price inputs.

The script consumes JSONL run records and never assumes or hardcodes vendor
pricing. Prices are USD per million tokens supplied by the caller.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def summarize(rows: list[dict[str, Any]], input_price: float, output_price: float) -> dict[str, Any]:
    total_input = sum(int(row.get("input_tokens", 0)) for row in rows)
    total_output = sum(int(row.get("output_tokens", 0)) for row in rows)
    correct = sum(bool(row.get("correct")) for row in rows)
    cost = (total_input * input_price + total_output * output_price) / 1_000_000
    return {
        "model": rows[0].get("model", "unspecified") if rows else "unspecified",
        "cases": len(rows), "correct_verdicts": correct,
        "accuracy": correct / len(rows) if rows else 0.0,
        "input_tokens": total_input, "output_tokens": total_output,
        "estimated_cost_usd": cost,
        "cost_per_correct_verdict_usd": cost / correct if correct else None,
        "pricing_basis": "caller-supplied USD per 1M tokens",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runs", type=Path, help="JSON object with small and large JSONL paths")
    parser.add_argument("--small-input-usd-per-million", type=float, required=True)
    parser.add_argument("--small-output-usd-per-million", type=float, required=True)
    parser.add_argument("--large-input-usd-per-million", type=float, required=True)
    parser.add_argument("--large-output-usd-per-million", type=float, required=True)
    args = parser.parse_args()
    config = json.loads(args.runs.read_text(encoding="utf-8"))
    reports = {}
    for name, ip, op in (
        ("small", args.small_input_usd_per_million, args.small_output_usd_per_million),
        ("large", args.large_input_usd_per_million, args.large_output_usd_per_million),
    ):
        path = Path(config[name])
        rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
        reports[name] = summarize(rows, ip, op)
    print(json.dumps(reports, indent=2))


if __name__ == "__main__":
    main()
