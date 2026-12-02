"""Document and citation response contracts."""

from pydantic import BaseModel


class DocumentSummary(BaseModel):
    source_id: str
    scheme_name: str
    authority: str
    filename: str
    source_url: str | None = None
    source_page_url: str | None = None
    document_year_or_period: str | None = None
    review_status: str
    chunk_count: int = 0
    page_count: int = 0
    first_page: int | None = None
    last_page: int | None = None
    pdf_available: bool


class DocumentDetail(DocumentSummary):
    download_url: str | None = None
    notes: str | None = None


class CitationResponse(BaseModel):
    chunk_id: str
    source_id: str
    scheme_name: str
    authority: str
    filename: str
    page_number: int
    section_title: str | None = None
    section_path: list[str]
    review_status: str
    document_year_or_period: str | None = None
    source_url: str | None = None
    source_page_url: str | None = None
    pdf_url: str
    page_reference: str
    text: str
