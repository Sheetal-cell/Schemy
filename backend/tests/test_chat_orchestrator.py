import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.routers import chat as chat_router
from app.schemas.chat import ChatRequest
from app.services.chat_orchestrator import ChatOrchestrator


def make_request(**overrides):
    values = {
        "message": "Check my scholarship eligibility.",
        "lang_hint": "en",
        "profile": {},
        "history": [],
    }
    values.update(overrides)
    return ChatRequest(**values)


def test_chat_request_accepts_valid_profile_and_history():
    request = make_request(
        profile={"annual_family_income_inr": 250_000},
        history=[{"role": "user", "content": "Hello"}],
    )

    assert request.profile.annual_family_income_inr == 250_000
    assert request.history[0].content == "Hello"


@pytest.mark.parametrize("message", ["", "x" * 1001])
def test_chat_request_rejects_invalid_message_length(message):
    with pytest.raises(ValidationError):
        make_request(message=message)


def test_chat_request_rejects_more_than_six_history_turns():
    history = [{"role": "user", "content": str(index)} for index in range(7)]

    with pytest.raises(ValidationError):
        make_request(history=history)


def test_eligibility_turn_yields_events_in_order():
    request = make_request(profile={"annual_family_income_inr": 250_000})

    events = list(ChatOrchestrator().run(request))
    event_names = [event.event for event in events]

    assert event_names[0] == "meta"
    assert event_names[1] == "verdicts"
    assert "token" in event_names
    assert event_names[-2:] == ["citations", "final"]
    assert event_names.index("verdicts") < event_names.index("token")
    assert event_names.index("token") < event_names.index("citations")
    assert events[-1].data["mode"] == "ELIGIBILITY"
    assert (
        events[-1].data["verdicts"][0]["conditions"][0]["citation_id"] == "c1"
    )


def test_missing_income_yields_slot_request_then_final():
    request = make_request()

    events = list(ChatOrchestrator().run(request))

    assert [event.event for event in events] == ["meta", "slot_request", "final"]
    assert events[1].data["slot"] == "annual_family_income_inr"
    assert events[2].data["slot_question"] == events[1].data


def test_hindi_request_keeps_ui_language_for_answer():
    request = make_request(
        message="क्या मैं छात्रवृत्ति के लिए पात्र हूँ?",
        lang_hint="hi",
        profile={"annual_family_income_inr": 250_000},
    )

    events = list(ChatOrchestrator().run(request))
    final = events[-1].data

    assert final["lang"] == "hi"
    assert "प्रोफ़ाइल पात्र है" in final["answer_text"]


def make_test_client(monkeypatch):
    app = FastAPI()
    app.include_router(chat_router.router, prefix="/api/v1")
    monkeypatch.setattr(chat_router, "orchestrator", ChatOrchestrator())
    return TestClient(app)


def test_post_chat_returns_chat_final(monkeypatch):
    client = make_test_client(monkeypatch)
    request = make_request(profile={"annual_family_income_inr": 250_000})

    response = client.post("/api/v1/chat", json=request.model_dump(mode="json"))

    assert response.status_code == 200
    assert response.json()["mode"] == "ELIGIBILITY"
    assert response.json()["trace_id"]


def test_post_chat_stream_returns_ordered_sse_events(monkeypatch):
    client = make_test_client(monkeypatch)
    request = make_request(profile={"annual_family_income_inr": 250_000})

    response = client.post("/api/v1/chat/stream", json=request.model_dump(mode="json"))
    event_names = [
        line.removeprefix("event: ")
        for line in response.text.splitlines()
        if line.startswith("event: ")
    ]

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    assert event_names[0] == "meta"
    assert event_names[1] == "verdicts"
    assert "token" in event_names
    assert event_names[-2:] == ["citations", "final"]
