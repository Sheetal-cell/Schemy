import asyncio
import hmac
import logging
import os
from contextlib import asynccontextmanager
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, status

from app.model_loader import model_loader
from app.schemas import (
    EmbedRequest,
    EmbedResponse,
    RerankRequest,
    RerankResponse,
)

logger = logging.getLogger(__name__)


async def _load_models_in_background() -> None:
    try:
        await asyncio.to_thread(model_loader.load)
    except Exception:
        logger.exception("Model initialization failed")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not model_loader.fake_models and not os.getenv("MODEL_SERVICE_API_KEY"):
        raise RuntimeError("MODEL_SERVICE_API_KEY must be configured")

    if model_loader.fake_models:
        model_loader.load()
    else:
        # Start the API immediately; model loading can take several minutes on CPU.
        app.state.model_load_task = asyncio.create_task(_load_models_in_background())

    yield


app = FastAPI(
    title="SchemeGuide Shared Model Service",
    version="1.0.0",
    lifespan=lifespan,
)


def verify_api_key(
    x_api_key: str | None = Header(default=None),
) -> None:
    expected = os.getenv("MODEL_SERVICE_API_KEY")

    if not expected:
        if model_loader.fake_models:
            return
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Model service authentication is not configured",
        )

    if x_api_key is None or not hmac.compare_digest(x_api_key, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing API key",
        )


@app.get("/health")
def health() -> dict[str, Any]:
    data = model_loader.health()
    return {"status": "ok" if data["ready"] else data["load_state"], **data}


@app.post(
    "/embed",
    response_model=EmbedResponse,
    dependencies=[Depends(verify_api_key)],
)
def embed(request: EmbedRequest) -> EmbedResponse:
    try:
        vectors = model_loader.embed(request.texts, request.task)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    return EmbedResponse(
        embeddings=vectors,
        model_id=model_loader.embedding["model_id"],
        model_revision=model_loader.embedding["revision"],
        dimension=model_loader.embedding["dimension"],
        fake_models=model_loader.fake_models,
    )


@app.post(
    "/rerank",
    response_model=RerankResponse,
    dependencies=[Depends(verify_api_key)],
)
def rerank(request: RerankRequest) -> RerankResponse:
    try:
        results = model_loader.rerank(
            request.query,
            [document.model_dump() for document in request.documents],
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    return RerankResponse(
        results=results,
        model_id=model_loader.reranker["model_id"],
        model_revision=model_loader.reranker["revision"],
        fake_models=model_loader.fake_models,
    )
