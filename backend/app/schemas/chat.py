from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.profile import UserProfile

Language = Literal["en", "hi"]
ChatMode = Literal["ELIGIBILITY", "QA", "REFUSAL"]
RefusalReason = Literal["LOW_CONFIDENCE", "OUT_OF_SCOPE", "INJECTION_SUSPECTED"]


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    lang_hint: Language
    profile: UserProfile
    history: list[ChatTurn] = Field(default_factory=list, max_length=6)


class UsageStats(BaseModel):
    prompt_tokens: int = 0
    completion_tokens: int = 0
    latency_ms: int = 0
    ttft_ms: int = 0
    est_cost_usd: float = 0.0


class ChatFinal(BaseModel):
    trace_id: str
    mode: ChatMode
    lang: Language
    answer_text: str
    verdicts: list[dict[str, object]] = Field(default_factory=list)
    citations: list[dict[str, object]] = Field(default_factory=list)
    slot_question: dict[str, object] | None = None
    refusal_reason: RefusalReason | None = None
    disclaimer: str
    usage: UsageStats = Field(default_factory=UsageStats)
