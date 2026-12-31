from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routers import (
    auth,
    citations,
    documents,
    eligibility,
    health,
    pdf_workflow,
    retrieval,
)
from app.core.config import settings
from app.routers import chat, traces


@asynccontextmanager
async def lifespan(_: FastAPI):
    pdf_workflow.sessions.start_cleanup()
    auth.auth_store.start_cleanup()
    try:
        yield
    finally:
        pdf_workflow.sessions.stop_cleanup()
        pdf_workflow.sessions.clear()
        auth.auth_store.stop_cleanup()
        auth.auth_store.clear()


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix=settings.api_v1_prefix)
app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(pdf_workflow.router, prefix=settings.api_v1_prefix)
app.include_router(retrieval.router, prefix=settings.api_v1_prefix)
app.include_router(documents.router, prefix=settings.api_v1_prefix)
app.include_router(citations.router, prefix=settings.api_v1_prefix)
app.include_router(eligibility.router, prefix=settings.api_v1_prefix)
app.include_router(chat.router, prefix=settings.api_v1_prefix)
app.include_router(traces.router, prefix=settings.api_v1_prefix)


@app.get("/")
def root() -> dict[str, str]:
    return {
        "name": settings.app_name,
        "docs": "/docs",
        "health": f"{settings.api_v1_prefix}/health",
    }
