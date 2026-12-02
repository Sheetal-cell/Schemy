import json
from urllib.error import URLError

import pytest
from pydantic import SecretStr

from app.clients import llm
from app.clients.llm import FakeLLMClient
from app.core.config import Settings


def test_fake_generate_returns_canned_text():
    client = FakeLLMClient("hello")

    assert client.generate("hi", system="sys") == "hello"


def test_fake_generate_uses_default_canned_text():
    assert FakeLLMClient().generate("hi") == "This is a fake answer."


def test_llm_provider_defaults_to_fake():
    assert Settings(_env_file=None).llm_provider == "fake"


def test_get_llm_client_returns_fake_by_default(monkeypatch):
    monkeypatch.setattr(llm.settings, "llm_provider", "fake")

    assert isinstance(llm.get_llm_client(), FakeLLMClient)


def test_get_llm_client_returns_ollama_when_selected(monkeypatch):
    expected_client = object()
    monkeypatch.setattr(llm.settings, "llm_provider", "ollama")
    monkeypatch.setattr(llm, "OllamaLLMClient", lambda: expected_client)

    client = llm.get_llm_client()

    assert isinstance(client, llm.CachingLLMClient)
    assert client.client is expected_client


def test_get_llm_client_rejects_unknown_provider(monkeypatch):
    monkeypatch.setattr(llm.settings, "llm_provider", "unknown")

    with pytest.raises(ValueError, match="Unsupported LLM_PROVIDER"):
        llm.get_llm_client()


def test_response_cache_reuses_only_identical_requests(tmp_path):
    class CountingClient:
        def __init__(self):
            self.calls = 0

        def generate(self, prompt, *, system=None):
            self.calls += 1
            return f"response-{self.calls}"

    model_client = CountingClient()
    cache_path = tmp_path / "responses.sqlite3"
    client = llm.CachingLLMClient(model_client, model="model-a", cache_path=cache_path)

    assert client.generate("prompt", system="system") == "response-1"
    assert client.generate("prompt", system="system") == "response-1"
    assert client.generate("prompt", system="different system") == "response-2"

    other_model = llm.CachingLLMClient(model_client, model="model-b", cache_path=cache_path)
    assert other_model.generate("prompt", system="system") == "response-3"
    assert model_client.calls == 3


def test_gemini_retries_once_and_uses_configured_timeout_and_payload(monkeypatch):
    class Response:
        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc_value, traceback):
            return False

        def read(self):
            return b'{"candidates":[{"content":{"parts":[{"text":"answer"}]}}]}'

    requests = []

    def fake_urlopen(request, timeout):
        requests.append((request, timeout))
        if len(requests) == 1:
            raise URLError("temporary failure")
        return Response()

    monkeypatch.setattr(llm.settings, "gemini_api_key", SecretStr("test-key"))
    monkeypatch.setattr(llm.settings, "gemini_timeout_seconds", 7)
    monkeypatch.setattr(llm, "urlopen", fake_urlopen)

    assert llm.GeminiLLMClient().generate("question", system="instructions") == "answer"
    assert len(requests) == 2
    assert all(timeout == 7 for _, timeout in requests)
    assert json.loads(requests[0][0].data) == {
        "contents": [{"parts": [{"text": "question"}]}],
        "generationConfig": {"temperature": 0},
        "systemInstruction": {"parts": [{"text": "instructions"}]},
    }


def test_gemini_stops_after_one_retry(monkeypatch):
    attempts = 0

    def failing_urlopen(request, timeout):
        nonlocal attempts
        attempts += 1
        raise URLError("offline")

    monkeypatch.setattr(llm.settings, "gemini_api_key", SecretStr("test-key"))
    monkeypatch.setattr(llm, "urlopen", failing_urlopen)

    with pytest.raises(RuntimeError, match="after one retry"):
        llm.GeminiLLMClient().generate("question")
    assert attempts == 2


def test_gemini_requires_api_key(monkeypatch):
    monkeypatch.setattr(llm.settings, "gemini_api_key", None)

    with pytest.raises(RuntimeError, match="GEMINI_API_KEY"):
        llm.GeminiLLMClient().generate("question")


def test_get_llm_client_caches_gemini_provider(monkeypatch):
    expected_client = object()
    monkeypatch.setattr(llm.settings, "llm_provider", "gemini")
    monkeypatch.setattr(llm, "GeminiLLMClient", lambda: expected_client)

    client = llm.get_llm_client()

    assert isinstance(client, llm.CachingLLMClient)
    assert client.client is expected_client
