import math
import re
import time
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from typing import Any

from app.repositories.trace_repo import InMemoryTraceRepository, TraceRepository
from app.schemas.trace import (
    SpanName,
    StageMetric,
    TraceRecord,
    TraceReport,
    TraceSpan,
)

MODEL_PRICES_USD_PER_MILLION = {
    "ollama-qwen2.5:7b": {"prompt": 0.0, "completion": 0.0},
    "gemini-2.0-flash": {"prompt": 0.10, "completion": 0.40},
}


class TraceService:
    def __init__(
        self,
        repository: TraceRepository | None = None,
        *,
        model_name: str = "ollama-qwen2.5:7b",
    ) -> None:
        self.repository = repository or InMemoryTraceRepository()
        self.model_name = model_name
        self.records: dict[str, TraceRecord] = {}

    @contextmanager
    def span(
        self,
        name: SpanName,
        *,
        trace_id: str,
        metadata: dict[str, Any] | None = None,
    ) -> Iterator[None]:
        start = time.perf_counter()
        started_at = datetime.now(UTC)
        try:
            yield
        finally:
            duration_ms = (time.perf_counter() - start) * 1000
            record = self.records.get(trace_id)
            if record is None:
                record = TraceRecord(
                    trace_id=trace_id,
                    redacted_query="",
                )
                self.records[trace_id] = record
            record.spans.append(
                TraceSpan(
                    name=name,
                    started_at=started_at,
                    duration_ms=duration_ms,
                    metadata=_small_metadata(metadata),
                )
            )

    def start_record(
        self,
        trace_id: str,
        redacted_query: str,
        slots_filled: list[str] | None = None,
    ) -> None:
        self.records[trace_id] = TraceRecord(
            trace_id=trace_id,
            redacted_query=redact_query(redacted_query),
            slots_filled=list(slots_filled or []),
        )

    def add_usage(
        self,
        trace_id: str,
        *,
        prompt_tokens: int,
        completion_tokens: int,
    ) -> None:
        record = self.records[trace_id]
        record.prompt_tokens += prompt_tokens
        record.completion_tokens += completion_tokens
        record.est_cost_usd = _estimate_cost(
            self.model_name,
            record.prompt_tokens,
            record.completion_tokens,
        )

    def finish(self, trace_id: str) -> TraceRecord:
        record = self.records[trace_id]
        self.repository.add(record)
        return record

    def report(self) -> TraceReport:
        records = self.repository.list()
        stage_values: dict[SpanName, list[float]] = {}
        prompt_tokens = 0
        completion_tokens = 0
        est_cost_usd = 0.0

        for record in records:
            prompt_tokens += record.prompt_tokens
            completion_tokens += record.completion_tokens
            est_cost_usd += record.est_cost_usd
            for span in record.spans:
                stage_values.setdefault(span.name, []).append(span.duration_ms)

        stage_metrics = [
            StageMetric(
                stage=stage,
                p50_latency_ms=_percentile(values, 50),
                p95_latency_ms=_percentile(values, 95),
                count=len(values),
            )
            for stage, values in sorted(stage_values.items())
        ]
        return TraceReport(
            stage_metrics=stage_metrics,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            est_cost_usd=est_cost_usd,
        )

    def list_records(self) -> list[TraceRecord]:
        return list(reversed(self.repository.list()))

    def get_record(self, trace_id: str) -> TraceRecord | None:
        get = getattr(self.repository, "get", None)
        if get is not None:
            return get(trace_id)
        for record in self.repository.list():
            if record.trace_id == trace_id:
                return record
        return None


def redact_query(query: str) -> str:
    redacted = re.sub(r"\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b", "[NAME]", query)
    redacted = re.sub(r"\d+(?:[,.]\d+)*", "[NUMBER]", redacted)
    common_sentence_starts = {
        "Can",
        "What",
        "The",
        "Please",
        "Hello",
        "Is",
        "Check",
        "Will",
        "I",
        "My",
    }

    def mask_name(match: re.Match[str]) -> str:
        word = match.group(0)
        return word if word in common_sentence_starts else "[NAME]"

    redacted = re.sub(r"\b[A-Z][a-z]{2,}\b", mask_name, redacted)
    return redacted


def _small_metadata(metadata: dict[str, Any] | None) -> dict[str, object]:
    if not metadata:
        return {}
    result: dict[str, object] = {}
    profile_keys = {
        "annual_family_income_inr",
        "category",
        "gender",
        "state_of_domicile",
        "class_level",
        "course_type",
        "marks_percent",
        "institution_type",
        "disability",
        "age",
    }
    for key, value in metadata.items():
        if key in profile_keys or "profile" in key.lower():
            continue
        if isinstance(value, (str, int, float, bool)) or value is None:
            result[key] = value
    return result


def _estimate_cost(model_name: str, prompt_tokens: int, completion_tokens: int) -> float:
    price = MODEL_PRICES_USD_PER_MILLION.get(
        model_name,
        {"prompt": 0.0, "completion": 0.0},
    )
    return (
        prompt_tokens * price["prompt"] / 1_000_000
        + completion_tokens * price["completion"] / 1_000_000
    )


def _percentile(values: list[float], percentile: int) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    position = (len(ordered) - 1) * percentile / 100
    lower = math.floor(position)
    upper = math.ceil(position)
    if lower == upper:
        return ordered[lower]
    fraction = position - lower
    return ordered[lower] + (ordered[upper] - ordered[lower]) * fraction
