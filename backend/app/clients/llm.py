import hashlib
import json
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Protocol
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import ollama

from app.core.config import settings


class LLMClient(Protocol):
    def generate(self, prompt: str, *, system: str | None = None) -> str: ...


class OllamaLLMClient:
    def __init__(self) -> None:
        self.client = ollama.Client(
            host=settings.ollama_base_url,
            timeout=settings.ollama_timeout_seconds,
        )

    def generate(self, prompt: str, *, system: str | None = None) -> str:
        response = self.client.generate(
            model=settings.ollama_model,
            prompt=prompt,
            system=system,
            options={"temperature": 0},
        )
        return response["response"]


class FakeLLMClient:
    def __init__(self, canned: str = "This is a fake answer.") -> None:
        self.canned = canned

    def generate(self, prompt: str, *, system: str | None = None) -> str:
        return self.canned


class GeminiLLMClient:
    def generate(self, prompt: str, *, system: str | None = None) -> str:
        if settings.gemini_api_key is None:
            raise RuntimeError("GEMINI_API_KEY must be configured to use the Gemini provider")

        api_key = settings.gemini_api_key.get_secret_value()
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.gemini_model}:generateContent?{urlencode({'key': api_key})}"
        )
        body = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0},
        }
        if system is not None:
            body["systemInstruction"] = {"parts": [{"text": system}]}
        request = Request(
            url,
            data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )

        for attempt in range(2):
            try:
                with urlopen(request, timeout=settings.gemini_timeout_seconds) as response:
                    result = json.loads(response.read().decode("utf-8"))
                break
            except HTTPError as error:
                if error.code >= 500 and attempt == 0:
                    continue
                raise RuntimeError(f"Gemini API returned HTTP {error.code}") from None
            except (TimeoutError, URLError):
                if attempt == 0:
                    continue
                raise RuntimeError("Gemini request failed after one retry") from None

        try:
            return result["candidates"][0]["content"]["parts"][0]["text"]
        except (IndexError, KeyError, TypeError) as error:
            raise RuntimeError("Gemini API returned an unexpected response") from error


class CachingLLMClient:
    def __init__(self, client: LLMClient, *, model: str, cache_path: Path | None = None) -> None:
        self.client = client
        self.model = model
        self.cache_path = cache_path or Path.home() / ".schemeguide" / "llm-cache.sqlite3"

    def generate(self, prompt: str, *, system: str | None = None) -> str:
        key_data = json.dumps(
            [self.model, system, prompt],
            ensure_ascii=False,
            separators=(",", ":"),
        ).encode("utf-8")
        cache_key = hashlib.sha256(key_data).hexdigest()
        self.cache_path.parent.mkdir(parents=True, exist_ok=True)

        with closing(sqlite3.connect(self.cache_path)) as connection:
            connection.execute(
                "CREATE TABLE IF NOT EXISTS llm_responses "
                "(cache_key TEXT PRIMARY KEY, response TEXT NOT NULL)"
            )
            row = connection.execute(
                "SELECT response FROM llm_responses WHERE cache_key = ?", (cache_key,)
            ).fetchone()
            if row is not None:
                return row[0]

            response = self.client.generate(prompt, system=system)
            connection.execute(
                "INSERT INTO llm_responses (cache_key, response) VALUES (?, ?)",
                (cache_key, response),
            )
            connection.commit()
            return response


def get_llm_client() -> LLMClient:
    if settings.llm_provider == "fake":
        return FakeLLMClient()
    if settings.llm_provider == "ollama":
        return CachingLLMClient(OllamaLLMClient(), model=settings.ollama_model)
    if settings.llm_provider == "gemini":
        return CachingLLMClient(GeminiLLMClient(), model=settings.gemini_model)
    raise ValueError(f"Unsupported LLM_PROVIDER: {settings.llm_provider}")
