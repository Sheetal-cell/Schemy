import re
from typing import Annotated

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import JSONResponse

from app.api.routers.auth import get_current_user
from app.core.config import settings
from app.schemas.pdf_workflow import DraftRequest, VerdictRequest
from app.services.google_oauth import AuthUser
from app.services.pdf_workflow import (
    PDFWorkflowError,
    create_verdict,
    inspect_pdf,
    prepare_draft,
    verify_verdict,
)
from app.services.runtime import pdf_sessions

router = APIRouter(tags=["pdf-workflow"])
sessions = pdf_sessions


def _error_response(error: PDFWorkflowError) -> JSONResponse:
    return JSONResponse(
        status_code=error.status_code,
        content={"error": {"code": error.code, "message": error.message}},
    )


@router.post("/pdf-sessions", status_code=201)
async def upload_pdf(
    file: Annotated[UploadFile, File()],
    user: Annotated[AuthUser, Depends(get_current_user)],
):
    content = await file.read(settings.pdf_max_file_size_bytes + 1)
    await file.close()
    if len(content) > settings.pdf_max_file_size_bytes:
        return JSONResponse(
            status_code=413,
            content={
                "error": {
                    "code": "FILE_SIZE_LIMIT_EXCEEDED",
                    "message": (
                        f"The PDF exceeds the {settings.pdf_max_file_size_bytes}-byte limit."
                    ),
                }
            },
        )
    if file.content_type not in {"application/pdf", "application/octet-stream"}:
        return JSONResponse(
            status_code=415,
            content={"error": {"code": "INVALID_MEDIA_TYPE", "message": "Upload a PDF file."}},
        )
    try:
        pages, scan = inspect_pdf(
            content,
            max_pages=settings.pdf_max_pages,
            max_text_chars=settings.pdf_max_extracted_text_chars,
        )
        filename = (file.filename or "upload.pdf").replace("\\", "/").rsplit("/", 1)[-1]
        filename = re.sub(r"[\x00-\x1f\x7f]", "", filename)[:255] or "upload.pdf"
        session = sessions.create(filename, pages, scan, owner_id=user.user_id)
    except PDFWorkflowError as error:
        return _error_response(error)
    finally:
        del content
    return {
        "session_id": session.session_id,
        "filename": session.filename,
        "page_count": len(session.pages),
        "expires_after_seconds": sessions.ttl_seconds,
        "max_file_size_bytes": settings.pdf_max_file_size_bytes,
        "max_pages": settings.pdf_max_pages,
        "max_extracted_text_chars": settings.pdf_max_extracted_text_chars,
        "security_scan": scan,
    }


@router.post("/pdf-sessions/{session_id}/draft")
def draft(
    session_id: str,
    body: DraftRequest,
    user: Annotated[AuthUser, Depends(get_current_user)],
):
    try:
        return prepare_draft(sessions.get(session_id, owner_id=user.user_id), body.question)
    except PDFWorkflowError as error:
        return _error_response(error)


@router.post("/pdf-sessions/{session_id}/verdict")
def verdict(
    session_id: str,
    body: VerdictRequest,
    user: Annotated[AuthUser, Depends(get_current_user)],
):
    try:
        return create_verdict(
            sessions.get(session_id, owner_id=user.user_id), body.answers
        )
    except PDFWorkflowError as error:
        return _error_response(error)


@router.post("/pdf-sessions/{session_id}/verify")
def verify(
    session_id: str,
    user: Annotated[AuthUser, Depends(get_current_user)],
):
    try:
        return verify_verdict(sessions.get(session_id, owner_id=user.user_id))
    except PDFWorkflowError as error:
        return _error_response(error)


@router.delete("/pdf-sessions/{session_id}", status_code=204)
def end_session(
    session_id: str,
    user: Annotated[AuthUser, Depends(get_current_user)],
):
    try:
        sessions.delete(session_id, owner_id=user.user_id)
    except PDFWorkflowError as error:
        return _error_response(error)
    return None
