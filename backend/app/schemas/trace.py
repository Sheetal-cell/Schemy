from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

SpanName = Literal["guard", "router", "retrieve", "rerank", "llm", "engine", "verify"]


class TraceSpan(BaseModel):
    name: SpanName
    started_at: datetime
    duration_ms: float
    metadata: dict[str, object] = Field(default_factory=dict)


class TraceRecord(BaseModel):
    trace_id: str
    redacted_query: str
    slots_filled: list[str] = Field(default_factory=list)
    spans: list[TraceSpan] = Field(default_factory=list)
    prompt_tokens: int = 0
    completion_tokens: int = 0
    est_cost_usd: float = 0.0


class StageMetric(BaseModel):
    stage: SpanName
    p50_latency_ms: float
    p95_latency_ms: float
    count: int


class TraceReport(BaseModel):
    stage_metrics: list[StageMetric]
    prompt_tokens: int
    completion_tokens: int
    est_cost_usd: float
