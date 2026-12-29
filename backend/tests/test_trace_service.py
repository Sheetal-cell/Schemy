from datetime import datetime

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine

from app.repositories.trace_repo import InMemoryTraceRepository, SQLTraceRepository
from app.routers import traces as traces_router
from app.schemas.trace import TraceRecord, TraceSpan
from app.services.trace_service import TraceService, redact_query


def test_trace_record_serializes_without_profile_values():
    span = TraceSpan(
        name="guard",
        started_at=datetime(2026, 11, 25),
        duration_ms=1.5,
        metadata={"message_length": 42},
    )
    record = TraceRecord(
        trace_id="trace-1",
        redacted_query="Check [NUMBER] eligibility",
        slots_filled=["category"],
        spans=[span],
    )

    data = record.model_dump(mode="json")

    assert data["redacted_query"] == "Check [NUMBER] eligibility"
    assert data["slots_filled"] == ["category"]
    assert "profile" not in data
    assert data["spans"][0]["duration_ms"] == 1.5


def test_span_records_duration_and_metadata():
    repository = InMemoryTraceRepository()
    service = TraceService(repository)
    service.start_record("trace-1", "Can user 250000 apply?")

    with service.span(
        "router",
        trace_id="trace-1",
        metadata={"mode": "ELIGIBILITY", "profile_value": 250000},
    ):
        pass
    record = service.finish("trace-1")

    assert record.spans[0].name == "router"
    assert record.spans[0].duration_ms >= 0
    assert record.spans[0].metadata == {"mode": "ELIGIBILITY"}
    assert record.redacted_query == "Can user [NUMBER] apply?"
    assert repository.list()[0].trace_id == "trace-1"


def test_redact_query_masks_numbers_emails_and_names():
    query = "Priya Singh earns 250000 and email priya@example.com"

    redacted = redact_query(query)

    assert "[NUMBER]" in redacted
    assert "[NAME]" in redacted
    assert "Priya" not in redacted
    assert "250000" not in redacted
    assert "priya@example.com" not in redacted


def test_report_calculates_stage_percentiles_and_usage():
    service = TraceService(InMemoryTraceRepository())
    for trace_id, duration in [("trace-1", 10), ("trace-2", 30)]:
        service.start_record(trace_id, "eligibility")
        record = service.records[trace_id]
        record.spans.append(
            TraceSpan(
                name="retrieve",
                started_at=datetime.now(),
                duration_ms=duration,
            )
        )
        service.add_usage(
            trace_id,
            prompt_tokens=100,
            completion_tokens=20,
        )
        service.finish(trace_id)

    report = service.report()

    assert report.prompt_tokens == 200
    assert report.completion_tokens == 40
    assert report.stage_metrics[0].stage == "retrieve"
    assert report.stage_metrics[0].p50_latency_ms == 20
    assert report.stage_metrics[0].p95_latency_ms == 29


def test_sql_trace_repository_round_trips_record(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'traces.sqlite3'}")
    repository = SQLTraceRepository(engine=engine)
    record = TraceRecord(
        trace_id="trace-1",
        redacted_query="eligibility [NUMBER]",
        slots_filled=["category"],
    )

    repository.add(record)

    assert repository.list()[0].trace_id == "trace-1"


def test_traces_report_endpoint_returns_empty_report():
    app = FastAPI()
    app.include_router(traces_router.router, prefix="/api/v1")
    client = TestClient(app)

    response = client.get("/api/v1/traces/report")

    assert response.status_code == 200
    assert response.json()["stage_metrics"] == []


def test_traces_routes_empty_detail_metrics_and_unknown():
    repository = InMemoryTraceRepository()
    traces_router.repository = repository
    traces_router.trace_service = TraceService(repository)
    app = FastAPI()
    app.include_router(traces_router.router, prefix="/api/v1")
    client = TestClient(app)

    assert client.get("/api/v1/traces").json() == []
    assert client.get("/api/v1/traces/missing").status_code == 404
    assert client.get("/api/v1/traces/missing").json()["detail"]["code"] == "NOT_FOUND"
    assert client.get("/api/v1/metrics/summary?window=24h").status_code == 200


def test_traces_list_paging_and_detail_redact_profile():
    repository = InMemoryTraceRepository()
    traces_router.repository = repository
    service = TraceService(repository)
    traces_router.trace_service = service

    for trace_id in ["trace-1", "trace-2", "trace-3"]:
        service.start_record(trace_id, "Priya earns 250000")
        service.finish(trace_id)

    app = FastAPI()
    app.include_router(traces_router.router, prefix="/api/v1")
    client = TestClient(app)

    first = client.get("/api/v1/traces?limit=2")
    assert first.status_code == 200
    assert [record["trace_id"] for record in first.json()] == ["trace-3", "trace-2"]

    second = client.get("/api/v1/traces?limit=2&cursor=trace-2")
    assert [record["trace_id"] for record in second.json()] == ["trace-1"]

    detail = client.get("/api/v1/traces/trace-1")
    assert detail.status_code == 200
    assert "250000" not in detail.text
    assert "Priya" not in detail.text
