from typing import Literal

from pydantic import BaseModel, Field, field_validator


class EmbedRequest(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=128)
    task: Literal["query", "passage"]

    @field_validator("texts")
    @classmethod
    def validate_texts(cls, texts: list[str]) -> list[str]:
        if any(not text.strip() for text in texts):
            raise ValueError("Texts must not be empty")
        if any(len(text) > 20_000 for text in texts):
            raise ValueError("Each text must contain at most 20,000 characters")
        return texts


class EmbedResponse(BaseModel):
    embeddings: list[list[float]]
    model_id: str
    model_revision: str
    dimension: int
    fake_models: bool


class RerankDocument(BaseModel):
    id: str = Field(min_length=1, max_length=256)
    text: str = Field(min_length=1, max_length=20_000)

    @field_validator("id", "text")
    @classmethod
    def validate_nonblank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Rerank document IDs and text must not be blank")
        return value


class RerankRequest(BaseModel):
    query: str = Field(min_length=1, max_length=20_000)
    documents: list[RerankDocument] = Field(min_length=1, max_length=128)

    @field_validator("query")
    @classmethod
    def validate_query(cls, query: str) -> str:
        if not query.strip():
            raise ValueError("Query must not be blank")
        return query

    @field_validator("documents")
    @classmethod
    def validate_unique_document_ids(
        cls, documents: list[RerankDocument]
    ) -> list[RerankDocument]:
        ids = [document.id for document in documents]
        if len(ids) != len(set(ids)):
            raise ValueError("Rerank document IDs must be unique")
        return documents


class RerankResult(BaseModel):
    id: str
    score: float
    rank: int


class RerankResponse(BaseModel):
    results: list[RerankResult]
    model_id: str
    model_revision: str
    fake_models: bool
