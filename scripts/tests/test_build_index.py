import importlib.util
import json
import sys
from pathlib import Path
from typing import ClassVar

import pytest

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location(
    "schemeguide_build_index", ROOT / "scripts" / "build_index.py"
)
build_index = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(build_index)


def _chunk(chunk_id="chunk-1", text="A scholarship passage"):
    return {
        "chunk_id": chunk_id,
        "text": text,
        "source_id": "source-1",
        "scheme_name": "Test Scheme",
        "authority": "Test Authority",
        "filename": "scheme.pdf",
        "file_sha256": "file-hash",
        "page_number": 1,
        "chunk_index": 0,
    }


def _setup_builder(tmp_path, monkeypatch, *, cached_rows=None, health_overrides=None,
                   embed_overrides=None):
    config = {
        "embedding": {
            "model_id": "embedding-model",
            "revision": "embedding-revision",
            "dimension": 384,
        },
        "reranker": {
            "model_id": "reranker-model",
            "revision": "reranker-revision",
        },
    }
    config_path = tmp_path / "models.json"
    config_path.write_text(json.dumps(config), encoding="utf-8")
    chunks_path = tmp_path / "chunks.jsonl"
    chunks_path.write_text(json.dumps(_chunk()) + "\n", encoding="utf-8")
    schema_path = tmp_path / "chunks.sql"
    cache_schema_path = tmp_path / "cache.sql"
    schema_path.write_text("SELECT 1;", encoding="utf-8")
    cache_schema_path.write_text("SELECT 1;", encoding="utf-8")
    output_path = tmp_path / "manifest.json"

    monkeypatch.setattr(build_index, "ROOT", tmp_path)
    monkeypatch.setattr(build_index, "CONFIG_PATH", config_path)
    monkeypatch.setattr(build_index, "SCHEMA_PATH", schema_path)
    monkeypatch.setattr(build_index, "CACHE_SCHEMA_PATH", cache_schema_path)
    monkeypatch.setattr(build_index, "git_sha", lambda: "test-sha")
    monkeypatch.setenv("EMBEDDER_URL", "http://model-service:8001")
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost/test")

    vector = [0.125] * 384
    health = {
        "ready": True,
        "models_loaded": True,
        "fake_models": False,
        "embedding_model": "embedding-model",
        "embedding_revision": "embedding-revision",
        "embedding_dimension": 384,
        "reranker_model": "reranker-model",
        "reranker_revision": "reranker-revision",
    }
    health.update(health_overrides or {})
    embedding_payload = {
        "fake_models": False,
        "model_id": "embedding-model",
        "model_revision": "embedding-revision",
        "dimension": 384,
        "embeddings": [vector],
    }
    embedding_payload.update(embed_overrides or {})

    class Response:
        def __init__(self, payload):
            self.payload = payload

        def raise_for_status(self):
            return None

        def json(self):
            return self.payload

    class ModelClient:
        post_calls: ClassVar[list] = []

        def __init__(self, **kwargs):
            self.kwargs = kwargs

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def get(self, path):
            assert path == "/health"
            return Response(health)

        def post(self, path, json):
            self.post_calls.append((path, json))
            return Response(embedding_payload)

    class Cursor:
        def __init__(self, rows=None, count=1):
            self.rows = rows or []
            self.count = count

        def fetchall(self):
            return self.rows

        def fetchone(self):
            return (self.count,)

    class Connection:
        def __init__(self):
            self.calls = []

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def execute(self, query, params=None):
            self.calls.append((query, params))
            if "SELECT sha256, vector::text FROM embedding_cache" in query:
                return Cursor(cached_rows)
            if "SELECT COUNT(*) FROM schemeguide_chunks" in query:
                return Cursor(count=1)
            return Cursor()

    connection = Connection()
    monkeypatch.setattr(build_index.httpx, "Client", ModelClient)
    monkeypatch.setattr(build_index.psycopg, "connect", lambda dsn: connection)
    monkeypatch.setattr(
        sys,
        "argv",
        [
            "build_index.py",
            "--chunks",
            str(chunks_path),
            "--batch-size",
            "8",
            "--output",
            str(output_path),
        ],
    )
    return output_path, connection, ModelClient, vector


def test_read_chunks_accepts_valid_rows_and_blank_lines(tmp_path):
    path = tmp_path / "chunks.jsonl"
    path.write_text(json.dumps(_chunk()) + "\n\n", encoding="utf-8")

    assert build_index.read_chunks(path) == [_chunk()]


@pytest.mark.parametrize(
    ("content", "message"),
    [
        ('{"chunk_id":', "Invalid JSON on line 1"),
        (json.dumps({"text": "passage"}), "no chunk_id"),
        (json.dumps({"chunk_id": "c1", "text": "  "}), "empty text"),
        (
            json.dumps(_chunk()) + "\n" + json.dumps(_chunk()),
            "Duplicate chunk_id",
        ),
        ("", "No chunks found"),
    ],
)
def test_read_chunks_rejects_invalid_input(tmp_path, content, message):
    path = tmp_path / "bad.jsonl"
    path.write_text(content, encoding="utf-8")

    with pytest.raises(ValueError, match=message):
        build_index.read_chunks(path)


def test_main_builds_index_and_records_cache_misses(tmp_path, monkeypatch):
    output, connection, model_client, _ = _setup_builder(tmp_path, monkeypatch)

    assert build_index.main() == 0

    manifest = json.loads(output.read_text(encoding="utf-8"))
    assert manifest["index_row_count"] == 1
    assert manifest["embedding_cache_hits"] == 0
    assert manifest["embedding_cache_misses"] == 1
    assert manifest["fake_models"] is False
    assert len(model_client.post_calls) == 1
    assert any("INSERT INTO embedding_cache" in query for query, _ in connection.calls)
    assert any("INSERT INTO schemeguide_chunks" in query for query, _ in connection.calls)


def test_main_reuses_cached_embedding_without_calling_embed(tmp_path, monkeypatch):
    vector = [0.25] * 384
    import hashlib

    digest = hashlib.sha256(b"A scholarship passage").hexdigest()
    output, connection, model_client, _ = _setup_builder(
        tmp_path,
        monkeypatch,
        cached_rows=[(digest, "[" + ",".join(map(str, vector)) + "]")],
    )

    assert build_index.main() == 0

    manifest = json.loads(output.read_text(encoding="utf-8"))
    assert manifest["embedding_cache_hits"] == 1
    assert manifest["embedding_cache_misses"] == 0
    assert model_client.post_calls == []
    assert any("INSERT INTO schemeguide_chunks" in query for query, _ in connection.calls)


def test_main_rejects_wrong_model_revision_before_database_access(tmp_path, monkeypatch):
    _output, _connection, _client, _vector = _setup_builder(
        tmp_path,
        monkeypatch,
        health_overrides={"embedding_revision": "wrong-revision"},
    )

    def fail_connect(_dsn):
        pytest.fail("database must not be accessed for a mismatched model")

    monkeypatch.setattr(build_index.psycopg, "connect", fail_connect)
    with pytest.raises(RuntimeError, match="does not match configs/models.json"):
        build_index.main()


def test_main_rejects_fake_model_service(tmp_path, monkeypatch):
    _output, _connection, _client, _vector = _setup_builder(
        tmp_path,
        monkeypatch,
        health_overrides={"fake_models": True},
    )

    with pytest.raises(RuntimeError, match="real \\(non-fake\\) model weights"):
        build_index.main()


def test_main_rejects_embedding_response_with_wrong_dimension_metadata(tmp_path, monkeypatch):
    _output, _connection, _client, _vector = _setup_builder(
        tmp_path,
        monkeypatch,
        embed_overrides={"dimension": 128},
    )

    with pytest.raises(RuntimeError, match="metadata/count mismatch"):
        build_index.main()


def test_main_rejects_embedding_vector_with_wrong_length(tmp_path, monkeypatch):
    _output, _connection, _client, _vector = _setup_builder(
        tmp_path,
        monkeypatch,
        embed_overrides={"embeddings": [[0.1, 0.2]]},
    )

    with pytest.raises(RuntimeError, match="vector dimension mismatch"):
        build_index.main()


def test_main_rejects_database_row_count_mismatch(tmp_path, monkeypatch):
    output, connection, _client, _vector = _setup_builder(tmp_path, monkeypatch)
    original_execute = connection.execute

    def wrong_count(query, params=None):
        if "SELECT COUNT(*) FROM schemeguide_chunks" in query:
            class WrongCount:
                def fetchone(self):
                    return (0,)
            return WrongCount()
        return original_execute(query, params)

    monkeypatch.setattr(connection, "execute", wrong_count)
    with pytest.raises(RuntimeError, match="Index row count mismatch"):
        build_index.main()
    assert not output.exists()
