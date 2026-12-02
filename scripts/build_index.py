"""Build pgvector index using pinned model service and persistent embedding cache."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx
import psycopg

ROOT = Path(__file__).resolve().parents[1]
CONFIG_PATH = ROOT / "configs" / "models.json"
CHUNKS_PATH = ROOT / "data" / "processed" / "chunks.jsonl"
SCHEMA_PATH = ROOT / "infra" / "migrations" / "001_schemeguide_chunks.sql"
CACHE_SCHEMA_PATH = ROOT / "infra" / "migrations" / "002_embedding_cache.sql"


def git_sha() -> str:
    try:
        return subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True, stderr=subprocess.DEVNULL).strip()
    except (subprocess.CalledProcessError, FileNotFoundError):
        return "unknown"


def read_chunks(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    seen: set[str] = set()
    with path.open(encoding="utf-8") as stream:
        for line_number, line in enumerate(stream, start=1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON on line {line_number}: {exc}") from exc
            chunk_id, text = row.get("chunk_id"), row.get("text")
            if not isinstance(chunk_id, str) or not chunk_id.strip():
                raise ValueError(f"Line {line_number} has no chunk_id")
            if not isinstance(text, str) or not text.strip():
                raise ValueError(f"Line {line_number} has empty text")
            if chunk_id in seen:
                raise ValueError(f"Duplicate chunk_id: {chunk_id}")
            seen.add(chunk_id)
            rows.append(row)
    if not rows:
        raise ValueError(f"No chunks found in {path}")
    return rows


def normalized_dsn() -> str:
    return os.getenv("DATABASE_URL", "postgresql://schemeguide:schemeguide_dev@localhost:5432/schemeguide").replace("postgresql+psycopg://", "postgresql://", 1)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chunks", type=Path, default=CHUNKS_PATH)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--output", type=Path, default=ROOT / "data" / "processed" / "index-build.json")
    args = parser.parse_args()
    if not 1 <= args.batch_size <= 128:
        parser.error("--batch-size must be between 1 and 128")

    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8-sig"))
    embedding, reranker = config["embedding"], config["reranker"]
    model_id, revision, dimension = embedding["model_id"], embedding["revision"], embedding["dimension"]
    if dimension != 384:
        raise ValueError("The database schema currently requires 384-dimensional embeddings")

    base_url = os.getenv("EMBEDDER_URL", "http://localhost:8001").rstrip("/")
    api_key = os.getenv("MODEL_SERVICE_API_KEY", "")
    headers = {"X-API-Key": api_key} if api_key else {}
    timeout = float(os.getenv("MODEL_SERVICE_TIMEOUT", "120"))
    chunks_path = args.chunks if args.chunks.is_absolute() else ROOT / args.chunks
    rows = read_chunks(chunks_path)
    chunks_sha256 = hashlib.sha256(chunks_path.read_bytes()).hexdigest()

    with httpx.Client(base_url=base_url, headers=headers, timeout=timeout) as client:
        health_response = client.get("/health")
        health_response.raise_for_status()
        health = health_response.json()
        if not health.get("ready") or not health.get("models_loaded") or health.get("fake_models") is not False:
            raise RuntimeError("Model service must be ready with real (non-fake) model weights")
        if (health.get("embedding_model"), health.get("embedding_revision"), health.get("embedding_dimension"),
            health.get("reranker_model"), health.get("reranker_revision")) != (
            model_id, revision, dimension, reranker["model_id"], reranker["revision"]):
            raise RuntimeError("Model service does not match configs/models.json")

        with psycopg.connect(normalized_dsn()) as connection:
            for schema_path in (SCHEMA_PATH, CACHE_SCHEMA_PATH):
                for statement in schema_path.read_text(encoding="utf-8").split(";"):
                    if statement.strip():
                        connection.execute(statement)

            # Hash each passage independently; cache entries are scoped to exact
            # model ID, immutable revision and vector dimension.
            keyed_rows = [(row, hashlib.sha256(row["text"].encode("utf-8")).hexdigest()) for row in rows]
            hashes = [digest for _, digest in keyed_rows]
            cached: dict[str, list[float]] = {}
            if hashes:
                cache_rows = connection.execute(
                    """SELECT sha256, vector::text FROM embedding_cache
                       WHERE sha256 = ANY(%s) AND model = %s
                         AND model_revision = %s AND dimension = %s""",
                    (hashes, model_id, revision, dimension),
                ).fetchall()
                for digest, vector_text in cache_rows:
                    cached[digest] = [float(value) for value in vector_text.strip("[]").split(",")]

            missing = [(row, digest) for row, digest in keyed_rows if digest not in cached]
            generated: dict[str, list[float]] = {}
            for start in range(0, len(missing), args.batch_size):
                batch = missing[start:start + args.batch_size]
                response = client.post("/embed", json={"texts": [row["text"] for row, _ in batch], "task": "passage"})
                response.raise_for_status()
                payload = response.json()
                vectors = payload.get("embeddings", [])
                if (payload.get("fake_models") is not False or payload.get("model_id") != model_id
                    or payload.get("model_revision") != revision or payload.get("dimension") != dimension
                    or len(vectors) != len(batch)):
                    raise RuntimeError("Embedding response metadata/count mismatch")
                for (_, digest), vector in zip(batch, vectors, strict=True):
                    if len(vector) != dimension:
                        raise RuntimeError("Embedding vector dimension mismatch")
                    values = [float(value) for value in vector]
                    generated[digest] = values
                    literal = "[" + ",".join(str(value) for value in values) + "]"
                    connection.execute(
                        """INSERT INTO embedding_cache (sha256, model, model_revision, dimension, vector)
                           VALUES (%s, %s, %s, %s, %s::vector)
                           ON CONFLICT (sha256, model, model_revision, dimension)
                           DO UPDATE SET vector = EXCLUDED.vector""",
                        (digest, model_id, revision, dimension, literal),
                    )
            vectors_by_hash = {**cached, **generated}

            connection.execute("DELETE FROM schemeguide_chunks")
            for row, digest in keyed_rows:
                vector = vectors_by_hash[digest]
                literal = "[" + ",".join(str(value) for value in vector) + "]"
                connection.execute(
                    """INSERT INTO schemeguide_chunks (
                        chunk_id, source_id, scheme_name, authority, source_url,
                        source_page_url, document_year_or_period, review_status,
                        filename, file_sha256, page_number, chunk_index, section_index,
                        section_title, section_path, extraction_method, ocr_languages,
                        text, char_count, embedding, embedding_model, embedding_revision,
                        embedding_fake_models
                    ) VALUES (
                        %(chunk_id)s, %(source_id)s, %(scheme_name)s, %(authority)s,
                        %(source_url)s, %(source_page_url)s, %(document_year_or_period)s,
                        %(review_status)s, %(filename)s, %(file_sha256)s, %(page_number)s,
                        %(chunk_index)s, %(section_index)s, %(section_title)s,
                        %(section_path)s::jsonb, %(extraction_method)s, %(ocr_languages)s,
                        %(text)s, %(char_count)s, %(embedding)s::vector, %(embedding_model)s,
                        %(embedding_revision)s, FALSE
                    )""",
                    {
                        "chunk_id": row["chunk_id"], "source_id": row["source_id"],
                        "scheme_name": row["scheme_name"], "authority": row["authority"],
                        "source_url": row.get("source_url"), "source_page_url": row.get("source_page_url"),
                        "document_year_or_period": row.get("document_year_or_period"),
                        "review_status": row.get("review_status", "review_required"),
                        "filename": row["filename"], "file_sha256": row["file_sha256"],
                        "page_number": row["page_number"], "chunk_index": row["chunk_index"],
                        "section_index": row.get("section_index", 0), "section_title": row.get("section_title"),
                        "section_path": json.dumps(row.get("section_path") or []),
                        "extraction_method": row.get("extraction_method", "unknown"),
                        "ocr_languages": row.get("ocr_languages"), "text": row["text"],
                        "char_count": row.get("char_count", len(row["text"])), "embedding": literal,
                        "embedding_model": model_id, "embedding_revision": revision,
                    },
                )
            db_count = connection.execute("SELECT COUNT(*) FROM schemeguide_chunks").fetchone()[0]
            if db_count != len(rows):
                raise RuntimeError(f"Index row count mismatch: expected {len(rows)}, got {db_count}")

    output = args.output if args.output.is_absolute() else ROOT / args.output
    output.parent.mkdir(parents=True, exist_ok=True)
    manifest = {
        "index_row_count": len(rows), "schema_version": 2,
        "created_utc": datetime.now(UTC).isoformat(), "git_sha": git_sha(),
        "chunks_file": str(chunks_path.relative_to(ROOT)) if chunks_path.is_relative_to(ROOT) else str(chunks_path),
        "chunks_sha256": chunks_sha256, "chunk_count": len(rows),
        "embedding_model": model_id, "embedding_revision": revision,
        "embedding_dimension": dimension, "reranker_model": reranker["model_id"],
        "reranker_revision": reranker["revision"], "fake_models": False,
        "model_service_url": base_url, "embedding_cache_hits": len(cached),
        "embedding_cache_misses": len(generated),
    }
    output.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (httpx.HTTPError, psycopg.Error, OSError, ValueError, KeyError, TypeError, RuntimeError) as exc:
        print(f"Index build failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        raise SystemExit(1)
