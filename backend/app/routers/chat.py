import json
from collections.abc import Generator

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.schemas.chat import ChatFinal, ChatRequest
from app.services.chat_orchestrator import ChatEvent, ChatOrchestrator

router = APIRouter(tags=["chat"])
orchestrator = ChatOrchestrator()


def _format_sse(event: ChatEvent) -> str:
    data = json.dumps(event.data, ensure_ascii=False, separators=(",", ":"))
    return f"event: {event.event}\ndata: {data}\n\n"


def _stream_events(request: ChatRequest) -> Generator[str, None, None]:
    for event in orchestrator.run(request):
        yield _format_sse(event)


@router.post("/chat", response_model=ChatFinal)
def chat(request: ChatRequest) -> ChatFinal:
    for event in orchestrator.run(request):
        if event.event == "final":
            return ChatFinal.model_validate(event.data)
        if event.event == "error":
            raise HTTPException(status_code=503, detail=event.data)
    raise RuntimeError("Chat orchestrator finished without a final event")


@router.post("/chat/stream")
def chat_stream(request: ChatRequest) -> StreamingResponse:
    return StreamingResponse(
        _stream_events(request),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
