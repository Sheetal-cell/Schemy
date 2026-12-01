import os

import pytest


os.environ["FAKE_MODELS"] = "1"


@pytest.fixture(autouse=True)
def isolate_model_service_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    """Keep contract tests deterministic when a developer shell exports an API key."""
    monkeypatch.delenv("MODEL_SERVICE_API_KEY", raising=False)
