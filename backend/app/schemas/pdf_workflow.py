from pydantic import BaseModel, Field


class DraftRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)


class VerdictRequest(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict)
