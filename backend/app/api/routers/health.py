from fastapi import APIRouter

from app.core.config import settings

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, object]:
    # TODO: add real DB/model readiness checks before deployment.
    return {
        "status": "ok",
        "db": "not_checked",
        "models_loaded": False,
        "corpus_version": None,
        "mock_mode": settings.mock_mode,
    }
