import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.repositories.trace_repo import InMemoryTraceRepository
from app.routers import chat as chat_router
from app.schemas.chat import ChatRequest
from app.services.chat_orchestrator import ChatOrchestrator
from app.services.explainer_service import ExplainerService
from app.services.trace_service import TraceService
from app.services.verifier_service import VerifierService


def make_request(**overrides):
    values = {
        "message": "Check my scholarship eligibility.",
        "lang_hint": "en",
        "profile": {},
        "history": [],
    }
    values.update(overrides)
    return ChatRequest(**values)


def complete_profile(**overrides):
    values = {
        "annual_family_income_inr": 250_000,
        "class_level": "ug",
        "study_mode": "regular",
        "institution_recognized": True,
        "availing_other_scholarship": False,
        "class_12_above_80th_percentile": True,
    }
    values.update(overrides)
    return values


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
    request = make_request(profile=complete_profile())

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
        events[-1].data["verdicts"][0]["official_url"]
        == "https://scholarships.gov.in/All-Scholarships"
    )
    assert events[-1].data["verdicts"][0]["conditions"][0]["citation_id"] == "c1"


def test_missing_income_yields_slot_request_then_final():
    request = make_request()

    events = list(ChatOrchestrator().run(request))

    assert [event.event for event in events] == ["meta", "slot_request", "final"]
    assert events[1].data["slot"] == "annual_family_income_inr"
    assert events[2].data["slot_question"] == events[1].data


def test_negative_pending_income_answer_returns_validation_error():
    request = make_request(
        message="-500",
        profile={},
        history=[
            {
                "role": "assistant",
                "content": "What is your family's total yearly income (in rupees)?",
            }
        ],
    )

    events = list(ChatOrchestrator().run(request))

    assert events[0].event == "meta"
    assert events[-1].event == "error"
    assert events[-1].data["code"] == "VALIDATION_ERROR"


def test_hindi_request_keeps_ui_language_for_answer():
    request = make_request(
        message="क्या मैं छात्रवृत्ति के लिए पात्र हूँ?",
        lang_hint="hi",
        profile=complete_profile(),
    )

    events = list(ChatOrchestrator().run(request))
    final = events[-1].data

    assert final["lang"] == "hi"
    assert "प्रोफ़ाइल पात्र है" in final["answer_text"]


def test_chat_llm_wall_time_cap_starts_when_request_runs(monkeypatch):
    from app.core import caps

    clock = [0.0]
    monkeypatch.setattr(caps.time, "monotonic", lambda: clock[0])
    orchestrator = ChatOrchestrator()
    clock[0] = 21.0

    events = list(orchestrator.run(make_request(profile=complete_profile())))

    assert events[-1].event == "final"
    assert not any(
        event.event == "error" and event.data.get("code") == "LLM_UNAVAILABLE"
        for event in events
    )


def make_test_client(monkeypatch):
    app = FastAPI()
    app.include_router(chat_router.router, prefix="/api/v1")
    monkeypatch.setattr(chat_router, "orchestrator", ChatOrchestrator())
    return TestClient(app)


def test_post_chat_returns_chat_final(monkeypatch):
    client = make_test_client(monkeypatch)
    request = make_request(profile=complete_profile())

    response = client.post("/api/v1/chat", json=request.model_dump(mode="json"))

    assert response.status_code == 200
    assert response.json()["mode"] == "ELIGIBILITY"
    assert response.json()["trace_id"]


def test_post_chat_stream_returns_ordered_sse_events(monkeypatch):
    client = make_test_client(monkeypatch)
    request = make_request(profile=complete_profile())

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


def test_application_registers_chat_and_trace_routes():
    from app.main import app

    paths = set(app.openapi()["paths"])

    assert "/api/v1/chat" in paths
    assert "/api/v1/chat/stream" in paths
    assert "/api/v1/traces/report" in paths


def test_chat_endpoint_returns_429_after_session_request_limit(monkeypatch):
    from app.core.rate_limiter import InMemoryRateLimiter
    from app.routers import chat as chat_router

    client = make_test_client(monkeypatch)
    monkeypatch.setattr(
        chat_router,
        "rate_limiter",
        InMemoryRateLimiter(limit=2, window_seconds=60),
    )
    request = make_request(profile=complete_profile())

    client.post(
        "/api/v1/chat",
        json=request.model_dump(mode="json"),
        headers={"X-Session-Id": "session-test"},
    )
    client.post(
        "/api/v1/chat",
        json=request.model_dump(mode="json"),
        headers={"X-Session-Id": "session-test"},
    )
    response = client.post(
        "/api/v1/chat",
        json=request.model_dump(mode="json"),
        headers={"X-Session-Id": "session-test"},
    )

    assert response.status_code == 429
    assert response.json()["error"]["code"] == "RATE_LIMITED"
    assert response.json()["error"]["retry_after_s"] >= 1


class BadAnswerLLMClient:
    def __init__(self):
        self.calls = 0

    def generate(self, prompt, *, system=None):
        self.calls += 1
        return "The invented limit is 999999 [9]."


def test_verifier_regeneration_fails_twice_then_refuses():
    bad_client = BadAnswerLLMClient()
    bad_explainer = ExplainerService(bad_client)
    request = make_request(profile=complete_profile())

    events = list(
        ChatOrchestrator(
            explainer=bad_explainer,
            verifier=VerifierService(),
        ).run(request)
    )

    assert bad_client.calls == 2
    assert events[-1].event == "final"
    assert events[-1].data["mode"] == "REFUSAL"
    assert events[-1].data["refusal_reason"] == "LOW_CONFIDENCE"


def test_orchestrator_writes_visible_trace_for_eligibility_turn():
    repository = InMemoryTraceRepository()
    trace_service = TraceService(repository)
    request = make_request(
        message="Priya earns 250000",
        profile=complete_profile(),
    )

    events = list(ChatOrchestrator(trace_service=trace_service).run(request))

    assert events[-1].event == "final"
    records = repository.list()
    assert len(records) == 1
    assert "250000" not in records[0].redacted_query
    assert {span.name for span in records[0].spans} >= {
        "guard",
        "router",
        "retrieve",
        "rerank",
        "engine",
        "llm",
        "verify",
    }
