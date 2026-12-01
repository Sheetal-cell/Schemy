import os

import pytest


os.environ["FAKE_MODELS"] = "1"
# Prevent developer-shell credentials from changing fake-mode contract tests.
os.environ["MODEL_SERVICE_API_KEY"] = ""


@pytest.fixture(autouse=True)
def isolate_model_service_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    """Restore the empty test key after tests that exercise authentication."""
    monkeypatch.setenv("MODEL_SERVICE_API_KEY", "")
