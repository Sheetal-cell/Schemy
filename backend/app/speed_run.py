import json
import statistics
import time
from pathlib import Path

from app.services.rule_engine import RuleEngine
from app.services.rule_loader import load_schemes

DATA = Path(__file__).resolve().parents[2] / "data"
HARDWARE = "Dell Inspiron 15, i5-1235U, 8 GB RAM, no GPU"
REPEATS = 200


def summary(values):
    cuts = statistics.quantiles(values, n=100, method="inclusive")
    return {"p50": cuts[49], "p95": cuts[94], "runs": len(values)}


def main():
    schemes = load_schemes(DATA / "gold")
    profiles = [
        json.loads(line)["profile"]
        for name in ("verdict.jsonl", "verdict_more.jsonl")
        for line in (DATA / "eval" / "cases" / name).read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    engine = RuleEngine()
    times = []
    for _ in range(REPEATS):
        for profile in profiles:
            start = time.perf_counter()
            engine.evaluate(profile, schemes, allow_unverified=True)
            times.append((time.perf_counter() - start) * 1000)
    result = summary(times)
    print(HARDWARE)
    print(
        f"Rule engine, {len(schemes)} schemes per check: "
        f"p50 {result['p50']:.3f} ms, p95 {result['p95']:.3f} ms ({result['runs']} checks)"
    )
    extraction = json.loads((DATA / "eval" / "extraction_results.json").read_text(encoding="utf-8"))
    seconds = [row["seconds"] for row in extraction["schemes"].values()]
    print(
        f"Extraction, {extraction['model']}: median {statistics.median(seconds):.1f} s, "
        f"slowest {max(seconds):.1f} s ({len(seconds)} schemes, one run each)"
    )


if __name__ == "__main__":
    main()
    