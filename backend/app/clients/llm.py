from typing import Protocol
import ollama
from app.core.config import settings

class LLMClient(Protocol):
    def generate(self, prompt: str, *, system: str | None = None) -> str: ...

class OllamaLLMClient:
    def __init__(self) -> None:
        self.client = ollama.Client(host=settings.ollama_base_url, timeout=settings.ollama_timeout_seconds)

    def generate(self, prompt: str, *, system: str | None = None) -> str:
        response = self.client.generate(model=settings.ollama_model, prompt=prompt, system=system, options={"temperature": 0})
        return response["response"]
