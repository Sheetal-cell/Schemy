import time
from dataclasses import dataclass
from datetime import date
from typing import Protocol


class LLMGenerateClient(Protocol):
    def generate(self, prompt: str, *, system: str | None = None) -> str: ...


class LLMCallLimitExceeded(RuntimeError):
    pass


class WallTimeExceeded(RuntimeError):
    pass


@dataclass(frozen=True)
class Caps:
    max_llm_calls: int = 6
    max_output_tokens: int = 600
    wall_time_seconds: float = 20.0
    slot_turn_limit: int = 5


class CappedLLMClient:
    def __init__(
        self,
        client: LLMGenerateClient,
        *,
        caps: Caps | None = None,
        start_monotonic: float | None = None,
        daily_budget: "DailyTokenBudget | None" = None,
    ) -> None:
        self.client = client
        self.caps = caps or Caps()
        self.start_monotonic = start_monotonic or time.monotonic()
        self.daily_budget = daily_budget
        self.llm_calls = 0
        self.output_tokens = 0

    def generate(self, prompt: str, *, system: str | None = None) -> str:
        if time.monotonic() - self.start_monotonic >= self.caps.wall_time_seconds:
            raise WallTimeExceeded("Request exceeded 20 second wall-time cap")
        if self.llm_calls >= self.caps.max_llm_calls:
            raise LLMCallLimitExceeded("Request exceeded 6 LLM call cap")

        estimated_tokens = len(prompt.split()) + len((system or "").split())
        if (
            self.daily_budget is not None
            and not self.daily_budget.reserve(estimated_tokens)
        ):
            raise LLMCallLimitExceeded("Daily token budget exhausted")

        self.llm_calls += 1
        response = self.client.generate(prompt, system=system)
        tokens = response.split()
        if len(tokens) > self.caps.max_output_tokens:
            response = " ".join(tokens[: self.caps.max_output_tokens])
        self.output_tokens += min(len(tokens), self.caps.max_output_tokens)
        return response


class DailyTokenBudget:
    def __init__(self, limit: int) -> None:
        self.limit = limit
        self._day = date.today()
        self._used = 0

    def reserve(self, estimated_tokens: int) -> bool:
        today = date.today()
        if today != self._day:
            self._day = today
            self._used = 0
        if self._used + estimated_tokens > self.limit:
            return False
        self._used += estimated_tokens
        return True

    @property
    def used(self) -> int:
        return self._used
