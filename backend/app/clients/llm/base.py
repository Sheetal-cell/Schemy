from abc import ABC, abstractmethod

from pydantic import BaseModel


class LLMResult(BaseModel):
    text: str
    prompt_tokens: int = 0
    completion_tokens: int = 0


class LLMClient(ABC):
    @abstractmethod
    def complete(self, system: str, user: str, temperature: float = 0.0) -> LLMResult: ...


class FakeLLMClient(LLMClient):
    def __init__(self, canned: str = "This is a fake answer."):
        self.canned = canned

    def complete(self, system, user, temperature=0.0):
        return LLMResult(text=self.canned)
