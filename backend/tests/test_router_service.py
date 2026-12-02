from app.schemas.chat import ChatRequest
from app.services.router_service import RouterService


class SequenceLLMClient:
    def __init__(self, responses):
        self.responses = iter(responses)
        self.calls = []

    def generate(self, prompt, *, system=None):
        self.calls.append((prompt, system))
        return next(self.responses)


def make_request(message="Check scholarship eligibility.", lang_hint="en"):
    return ChatRequest(
        message=message,
        lang_hint=lang_hint,
        profile={},
    )


def test_router_uses_ui_language_and_reports_devanagari_mismatch():
    client = SequenceLLMClient(
        ['{"lang":"en","mode":"ELIGIBILITY","scheme_hints":["post-matric"]}']
    )

    decision = RouterService(client).route(
        make_request("क्या मैं छात्रवृत्ति के लिए पात्र हूँ?", lang_hint="en")
    )

    assert decision.lang == "en"
    assert decision.router_lang == "en"
    assert decision.devanagari_lang == "hi"
    assert decision.language_mismatch is True
    assert decision.suggested_lang == "hi"
    assert decision.scheme_hints == ["post-matric"]


def test_router_retries_once_for_invalid_json():
    client = SequenceLLMClient(
        [
            "not JSON",
            '{"lang":"hi","mode":"QA","scheme_hints":[]}',
        ]
    )

    decision = RouterService(client).route(make_request(lang_hint="en"))

    assert len(client.calls) == 2
    assert "previous response was invalid" in client.calls[1][0]
    assert decision.mode == "QA"
    assert decision.lang == "en"


def test_router_falls_back_to_refusal_after_two_invalid_responses():
    client = SequenceLLMClient(["{}", '{"lang":"fr","mode":"ELIGIBILITY"}'])

    decision = RouterService(client).route(make_request())

    assert len(client.calls) == 2
    assert decision.mode == "REFUSAL"
    assert decision.lang == "en"
    assert decision.fallback_used is True
    assert decision.fallback_reason == "INVALID_ROUTER_RESPONSE"


def test_router_does_not_switch_language_silently():
    client = SequenceLLMClient(
        ['{"lang":"en","mode":"QA","scheme_hints":[]}']
    )

    decision = RouterService(client).route(
        make_request("A scholarship application asks for documents.", lang_hint="hi")
    )

    assert decision.lang == "hi"
    assert decision.router_lang == "en"
    assert decision.devanagari_lang == "en"
    assert decision.language_mismatch is True
    assert decision.suggested_lang == "en"
