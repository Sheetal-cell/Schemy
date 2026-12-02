"""Process-local service instances shared by API routers."""

from app.core.config import settings
from app.services.pdf_workflow import PDFSessionStore

pdf_sessions = PDFSessionStore(
    settings.pdf_session_ttl_seconds,
    max_sessions=settings.pdf_max_sessions,
)
