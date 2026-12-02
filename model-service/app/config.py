import json
import os
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parents[2]
DEFAULT_CONFIG_PATH = ROOT_DIR / "configs" / "models.json"


def load_config() -> dict[str, Any]:
    config_path = Path(os.getenv("MODEL_CONFIG_PATH", str(DEFAULT_CONFIG_PATH)))

    with config_path.open("r", encoding="utf-8-sig") as file:
        config = json.load(file)

    if config.get("config_version") != 1:
        raise ValueError("Unsupported model configuration version")

    embedding = config["embedding"]
    reranker = config["reranker"]

    if embedding["dimension"] != 384:
        raise ValueError("Unexpected embedding dimension")
    if len(embedding["revision"]) != 40:
        raise ValueError("Embedding revision must be an immutable commit SHA")
    if len(reranker["revision"]) != 40:
        raise ValueError("Reranker revision must be an immutable commit SHA")

    config["inference"]["fake_models"] = (
        os.getenv("FAKE_MODELS", "").strip().lower() in {"1", "true", "yes"}
    )
    config["inference"]["model_cache_dir"] = os.getenv(
        "MODEL_CACHE_DIR",
        config["inference"]["model_cache_dir"],
    )

    return config


CONFIG = load_config()
