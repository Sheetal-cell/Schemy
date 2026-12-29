from fastapi import APIRouter, HTTPException, Query

from app.repositories.trace_repo import InMemoryTraceRepository
from app.schemas.trace import TraceRecord, TraceReport
from app.services.trace_service import TraceService

router = APIRouter(tags=["traces"])
repository = InMemoryTraceRepository()
trace_service = TraceService(repository)


@router.get("/traces/report", response_model=TraceReport)
def trace_report() -> TraceReport:
    return trace_service.report()


@router.get("/traces", response_model=list[TraceRecord])
def list_traces(
    limit: int = Query(default=50, ge=1, le=200),
    cursor: str | None = None,
) -> list[TraceRecord]:
    records = trace_service.list_records()
    start = 0
    if cursor is not None:
        ids = [record.trace_id for record in records]
        if cursor not in ids:
            raise HTTPException(
                status_code=400,
                detail={"code": "INVALID_CURSOR", "message": "Unknown trace cursor."},
            )
        start = ids.index(cursor) + 1
    return records[start : start + limit]


@router.get("/traces/{trace_id}", response_model=TraceRecord)
def get_trace(trace_id: str) -> TraceRecord:
    record = trace_service.get_record(trace_id)
    if record is None:
        raise HTTPException(
            status_code=404,
            detail={
                "code": "NOT_FOUND",
                "message": "Trace not found.",
                "trace_id": trace_id,
            },
        )
    return record


@router.get("/metrics/summary", response_model=TraceReport)
def metrics_summary(window: str = "24h") -> TraceReport:
    if window not in {"24h", "7d", "30d"}:
        raise HTTPException(
            status_code=400,
            detail={"code": "INVALID_WINDOW", "message": "Unsupported metrics window."},
        )
    return trace_service.report()
