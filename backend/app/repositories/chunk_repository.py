"""PostgreSQL access for the shared pgvector chunk index."""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import psycopg
from psycopg.rows import dict_row


_CHUNK_COLUMNS = """
    chunk_id, source_id, scheme_name, authority, source_url, source_page_url,
    document_year_or_period, review_status, filename, page_number, chunk_index,
    section_index, section_title, section_path, extraction_method, ocr_languages,
    text, embedding_model, embedding_revision, embedding_fake_models
"""
_CONFIG_PATH = Path(__file__).resolve().parents[3] / "configs" / "models.json"


def database_dsn() -> str:
    value = os.getenv(
        "DATABASE_URL",
        "postgresql://schemeguide:schemeguide_dev@localhost:5432/schemeguide",
    )
    return value.replace("postgresql+psycopg://", "postgresql://", 1)


def _validate_rows(rows: list[dict[str, Any]]) -> None:
    if not rows:
        return
    expected = json.loads(_CONFIG_PATH.read_text(encoding="utf-8-sig"))["embedding"]
    for row in rows:
        if (
            row["embedding_fake_models"] is not False
            or row["embedding_model"] != expected["model_id"]
            or row["embedding_revision"] != expected["revision"]
        ):
            raise RuntimeError(
                "Stored index contains fake or model-mismatched embeddings; rebuild/restore "
                "the index with configs/models.json before retrieval"
            )


class PostgresChunkRepository:
    def __init__(self, dsn: str | None = None) -> None:
        self.dsn = dsn or database_dsn()

    def list_chunks(self) -> list[dict[str, Any]]:
        with psycopg.connect(self.dsn, row_factory=dict_row) as connection:
            rows = connection.execute(
                f"SELECT {_CHUNK_COLUMNS} FROM schemeguide_chunks ORDER BY chunk_id"
            ).fetchall()
        result = [dict(row) for row in rows]
        _validate_rows(result)
        return result

    def vector_search(
        self, vector: list[float], limit: int
    ) -> list[dict[str, Any]]:
        vector_literal = "[" + ",".join(str(float(value)) for value in vector) + "]"
        with psycopg.connect(self.dsn, row_factory=dict_row) as connection:
            rows = connection.execute(
                f"""
                SELECT {_CHUNK_COLUMNS},
                       1 - (embedding <=> %s::vector) AS semantic_score
                FROM schemeguide_chunks
                WHERE embedding_fake_models = FALSE
                ORDER BY embedding <=> %s::vector, chunk_id
                LIMIT %s
                """,
                (vector_literal, vector_literal, limit),
            ).fetchall()
        result = [dict(row) for row in rows]
        _validate_rows(result)
        return result
