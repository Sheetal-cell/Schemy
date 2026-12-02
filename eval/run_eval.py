"""Record reproducibility metadata for SchemeGuide evaluation runs."""

import argparse
import json
import subprocess
import urllib.error
import urllib.request
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]


def git_value(*args: str) -> str:
    try:
        return subprocess.check_output(
            ["git", *args],
            cwd=ROOT,
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
    except (subprocess.CalledProcessError, FileNotFoundError):
        return "unknown"


def get_model_service_health() -> dict[str, Any] | None:
    base_url = __import__("os").getenv(
        "EMBEDDER_URL", "http://localhost:8001"
    ).rstrip("/")

    try:
        request = urllib.request.Request(f"{base_url}/health")
        with urllib.request.urlopen(request, timeout=3) as response:
            return json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return None


def build_record(suite: str, metrics_file: str | None) -> dict[str, Any]:
    config = json.loads(
        (ROOT / "configs" / "models.json").read_text(encoding="utf-8-sig")
    )
    embedding = config["embedding"]
    reranker = config["reranker"]
    health = get_model_service_health()

    metrics = None
    if metrics_file:
        path = Path(metrics_file)
        if not path.is_absolute():
            path = ROOT / path
        metrics = json.loads(path.read_text(encoding="utf-8"))

    matches_config = None
    if health is not None:
        matches_config = (
            health.get("embedding_model") == embedding["model_id"]
            and health.get("embedding_revision") == embedding["revision"]
            and health.get("reranker_model") == reranker["model_id"]
            and health.get("reranker_revision") == reranker["revision"]
        )

    return {
        "schema_version": 1,
        "timestamp_utc": datetime.now(UTC).isoformat(),
        "suite": suite,
        "git_sha": git_value("rev-parse", "HEAD"),
        "git_dirty": bool(git_value("status", "--porcelain")),
        "embedding_model": embedding["model_id"],
        "embedding_revision": embedding["revision"],
        "embedding_dimension": embedding["dimension"],
        "reranker_model": reranker["model_id"],
        "reranker_revision": reranker["revision"],
        "model_service_reachable": health is not None,
        "model_service_matches_config": matches_config,
        "model_service_status": health.get("status") if health else None,
        "fake_models": health.get("fake_models") if health else None,
        "metrics": metrics,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--suite", required=True, help="Evaluation suite name")
    parser.add_argument("--metrics-file", help="Optional JSON metrics file")
    parser.add_argument(
        "--output",
        default="eval/results/runs.jsonl",
        help="JSONL output path",
    )
    args = parser.parse_args()

    output = Path(args.output)
    if not output.is_absolute():
        output = ROOT / output

    output.parent.mkdir(parents=True, exist_ok=True)
    record = build_record(args.suite, args.metrics_file)

    with output.open("a", encoding="utf-8") as file:
        file.write(json.dumps(record, ensure_ascii=False) + "\n")

    print(json.dumps(record, indent=2))


if __name__ == "__main__":
    main()
