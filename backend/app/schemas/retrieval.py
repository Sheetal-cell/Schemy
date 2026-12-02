"""Request and response contracts for hybrid retrieval."""

from pydantic import BaseModel, Field


class RetrievalRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    top_k: int = Field(default=10, ge=1, le=50)
    candidate_k: int = Field(default=50, ge=1, le=200)


class RetrievedChunk(BaseModel):
    chunk_id: str
    source_id: str
    scheme_name: str
    authority: str
    source_url: str | None = None
    source_page_url: str | None = None
    document_year_or_period: str | None = None
    review_status: str
    filename: str
    page_number: int
    chunk_index: int
    section_index: int
    section_title: str | None = None
    section_path: list[str] = Field(default_factory=list)
    extraction_method: str
    text: str
    lexical_rank: int | None = None
    lexical_score: float | None = None
    semantic_rank: int | None = None
    semantic_score: float | None = None
    rrf_score: float
    rerank_rank: int | None = None
    rerank_score: float | None = None


class RetrievalResponse(BaseModel):
    query: str
    results: list[RetrievedChunk]
    retrieval_method: str = "bm25+pgvector+rrf+rerank"
