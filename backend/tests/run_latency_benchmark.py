import json
import math
import platform
import sys
import time
from datetime import date
from pathlib import Path

import httpx


ROOT = Path(__file__).resolve().parents[2]
RESULTS_DIR = ROOT / "eval" / "results"
RESULTS_DOC = ROOT / "docs" / "RESULTS.md"

COMPLETE_PROFILE = {
    "annual_family_income_inr": 250000,
    "class_level": "ug",
    "study_mode": "regular",
    "institution_recognized": True,
    "availing_other_scholarship": False,
    "class_12_above_80th_percentile": True,
}

REQUESTS = [
    {
        "message": "Am I eligible for the central sector scholarship?",
        "lang_hint": "en",
        "profile": COMPLETE_PROFILE,
    },
    {
        "message": "क्या मैं छात्रवृत्ति के लिए पात्र हूं?",
        "lang_hint": "hi",
        "profile": COMPLETE_PROFILE,
    },
    {
        "message": "What documents are required for the scholarship application?",
        "lang_hint": "en",
        "profile": COMPLETE_PROFILE,
    },
    {
        "message": "छात्रवृत्ति आवेदन के लिए कौन से दस्तावेज चाहिए?",
        "lang_hint": "hi",
        "profile": COMPLETE_PROFILE,
    },
] 


def percentile(values: list[float], percentile_value: int) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    position = (len(ordered) - 1) * percentile_value / 100
    lower = math.floor(position)
    upper = math.ceil(position)
    if lower == upper:
        return ordered[lower]
    fraction = position - lower
    return ordered[lower] + (ordered[upper] - ordered[lower]) * fraction


def send_request(
    client: httpx.Client,
    base_url: str,
    request: dict,
    session_id: str,
) -> dict:
    started = time.perf_counter()
    ttft = None
    final_seen = None
    trace_id = None

    with client.stream(
        "POST",
        f"{base_url}/api/v1/chat/stream",
        headers={"Content-Type": "application/json", "X-Session-Id": session_id},
        json=request,
    ) as response:
        response.raise_for_status()
        event_name = None
        for raw_line in response.iter_lines():
            if raw_line.startswith("event: "):
                event_name = raw_line.removeprefix("event: ").strip()
            elif raw_line.startswith("data: "):
                data = json.loads(raw_line.removeprefix("data: "))
                if trace_id is None:
                    trace_id = data.get("trace_id")
                if event_name == "token" and ttft is None:
                    ttft = (time.perf_counter() - started) * 1000
                if event_name == "final":
                    final_seen = (time.perf_counter() - started) * 1000

    return {
        "ttft_ms": ttft,
        "full_answer_ms": final_seen,
        "trace_id": trace_id,
    }


def stage_percentiles(client: httpx.Client, base_url: str, trace_ids: list[str]) -> dict:
    totals: dict[str, list[float]] = {}
    for trace_id in trace_ids:
        if not trace_id:
            continue
        response = client.get(f"{base_url}/api/v1/traces/{trace_id}")
        if response.status_code != 200:
            continue
        for span in response.json().get("spans", []):
            totals.setdefault(span["name"], []).append(float(span["duration_ms"]))

    return {
        stage: {
            "p50_ms": percentile(values, 50),
            "p95_ms": percentile(values, 95),
        }
        for stage, values in sorted(totals.items())
    }


def main() -> None:
    base_url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
    warmup_count = 3
    measured_count = 30

    with httpx.Client(timeout=30.0) as client:
        for index in range(warmup_count):
            send_request(
                client,
                base_url,
                REQUESTS[index % len(REQUESTS)],
                f"latency-warm-{index}",
            )

        measured = []
        for index in range(measured_count):
            measured.append(
                send_request(
                    client,
                    base_url,
                    REQUESTS[index % len(REQUESTS)],
                    f"latency-run-{index}",
                )
            )

        trace_ids = [item["trace_id"] for item in measured]
        stage = stage_percentiles(client, base_url, trace_ids)

    ttft_values = [item["ttft_ms"] for item in measured if item["ttft_ms"] is not None]
    full_values = [
        item["full_answer_ms"] for item in measured if item["full_answer_ms"] is not None
    ]

    report = {
        "date": date.today().isoformat(),
        "warmup_requests": warmup_count,
        "measured_requests": measured_count,
        "phase": "warm",
        "cold_start_recorded": False,
        "base_url": base_url,
        "platform": platform.platform(),
        "machine": {
            "cpu": "12th Gen Intel(R) Core(TM) i5-12450HX",
            "physical_cores": 8,
            "logical_processors": 12,
            "ram_mb": 16092,
            "os": "Microsoft Windows 11 Home Single Language",
            "gpu_used": False,
            "gpu": "NVIDIA GeForce RTX 4050 Laptop GPU",
            "deployment": "local",
        },
        "models": {
            "llm": "fake provider (not Ollama/Gemini)",
            "provider": "fake",
            "embedder": "intfloat/multilingual-e5-small",
            "embedder_dimension": 384,
            "reranker": "BAAI/bge-reranker-v2-m3",
            "reranker_location": "CPU",
        },
        "settings": {
            "temperature": 0,
            "rerank_top_k": 10,
            "tau": "0.20 rerank score; 0.025 margin",
        },
        "ttft_ms": {
            "p50": percentile(ttft_values, 50),
            "p95": percentile(ttft_values, 95),
        },
        "full_answer_ms": {
            "p50": percentile(full_values, 50),
            "p95": percentile(full_values, 95),
        },
        "p95_stage_ms": stage,
        "targets": {
            "ttft_p50_ms": 1500,
            "full_answer_p95_ms": 8000,
        },
    }

    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    result_path = RESULTS_DIR / f"latency_{date.today().isoformat()}.json"
    result_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    ttft_pass = report["ttft_ms"]["p50"] <= 1500
    full_pass = report["full_answer_ms"]["p95"] <= 8000
    if stage:
        biggest_stage = max(
            stage.items(),
            key=lambda item: item[1]["p95_ms"],
        )[0]
    else:
        biggest_stage = "unknown"

    print(
        f"TTFT p50 {report['ttft_ms']['p50']:.1f} ms "
        f"({'PASS' if ttft_pass else 'MISS'}; target <=1500 ms)"
    )
    print(
        f"Full-answer p95 {report['full_answer_ms']['p95']:.1f} ms "
        f"({'PASS' if full_pass else 'MISS'}; target <=8000 ms)"
    )
    print(f"Biggest p95 stage: {biggest_stage}")
    print(f"Saved: {result_path}")

    docs = RESULTS_DOC.read_text(encoding="utf-8")
    heading = "## Track C latency report"
    line = (
        f"- Latency warm run ({measured_count} requests): TTFT p50 "
        f"{report['ttft_ms']['p50']:.1f} ms "
        f"({'target met' if ttft_pass else 'target missed'}); "
        f"full-answer p95 {report['full_answer_ms']['p95']:.1f} ms "
        f"({'target met' if full_pass else 'target missed'}); "
        f"largest p95 stage: {biggest_stage}."
    )
    if heading not in docs:
        docs = docs.rstrip() + "\n\n" + heading + "\n" + line + "\n"
    else:
        section_start = docs.index(heading)
        remainder = docs[section_start:].splitlines()
        replacement = [heading] + [
            existing for existing in remainder[1:]
            if not existing.startswith("- Latency warm run")
        ] + [line]
        docs = docs[:section_start] + "\n".join(replacement).rstrip() + "\n"
    RESULTS_DOC.write_text(docs, encoding="utf-8")


if __name__ == "__main__":
    main()
