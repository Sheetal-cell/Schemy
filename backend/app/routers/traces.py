from fastapi import APIRouter

from app.repositories.trace_repo import InMemoryTraceRepository
from app.schemas.trace import TraceReport
from app.services.trace_service import TraceService

router = APIRouter(tags=["traces"])
repository = InMemoryTraceRepository()
trace_service = TraceService(repository)


@router.get("/traces/report", response_model=TraceReport)
def trace_report() -> TraceReport:
    return trace_service.report()
