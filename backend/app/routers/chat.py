import json
from collections.abc import Generator

from fastapi import APIRouter, Header, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse

from app.core.rate_limiter import InMemoryRateLimiter
from app.schemas.chat import ChatFinal, ChatRequest
from app.services.chat_orchestrator import ChatEvent, ChatOrchestrator
from app.routers import traces as traces_router

router = APIRouter(tags=["chat"])
orchestrator = ChatOrchestrator(trace_service=traces_router.trace_service)
rate_limiter = InMemoryRateLimiter(limit=20, window_seconds=60)


def _rate_limit_key(request: Request, session_id: str | None) -> str:
    if session_id:
        return f"session:{session_id}"
    client_host = request.client.host if request.client is not None else "unknown"
    return f"ip:{client_host}"


def _rate_limited_response(retry_after_s: int) -> JSONResponse:
    return JSONResponse(
        status_code=429,
        headers={"Retry-After": str(retry_after_s)},
        content={
            "error": {
                "code": "RATE_LIMITED",
                "message": "Too many requests.",
                "trace_id": "",
                "retry_after_s": retry_after_s,
            }
        },
    )


def _format_sse(event: ChatEvent) -> str:
    data = json.dumps(event.data, ensure_ascii=False, separators=(",", ":"))
    return f"event: {event.event}\ndata: {data}\n\n"


def _stream_events(request: ChatRequest) -> Generator[str, None, None]:
    for event in orchestrator.run(request):
        yield _format_sse(event)


@router.post("/chat", response_model=ChatFinal)
def chat(
    request: ChatRequest,
    http_request: Request,
    x_session_id: str | None = Header(default=None),
) -> ChatFinal | JSONResponse:
    limit = rate_limiter.check(_rate_limit_key(http_request, x_session_id))
    if not limit.allowed:
        return _rate_limited_response(limit.retry_after_s)
    for event in orchestrator.run(request):
        if event.event == "final":
            return ChatFinal.model_validate(event.data)
        if event.event == "error":
            raise HTTPException(status_code=503, detail=event.data)
    raise RuntimeError("Chat orchestrator finished without a final event")


@router.post("/chat/stream", response_model=None)
def chat_stream(
    request: ChatRequest,
    http_request: Request,
    x_session_id: str | None = Header(default=None),
) -> StreamingResponse | JSONResponse:
    limit = rate_limiter.check(_rate_limit_key(http_request, x_session_id))
    if not limit.allowed:
        return _rate_limited_response(limit.retry_after_s)
    return StreamingResponse(
        _stream_events(request),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
