-- Canonical Track A retrieval-index schema. Keep in sync with scripts/build_index.py.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS schemeguide_chunks (
    chunk_id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL,
    scheme_name TEXT NOT NULL,
    authority TEXT NOT NULL,
    source_url TEXT,
    source_page_url TEXT,
    document_year_or_period TEXT,
    review_status TEXT NOT NULL DEFAULT 'review_required',
    filename TEXT NOT NULL,
    file_sha256 CHAR(64) NOT NULL,
    page_number INTEGER NOT NULL CHECK (page_number > 0),
    chunk_index INTEGER NOT NULL CHECK (chunk_index > 0),
    section_index INTEGER NOT NULL DEFAULT 0,
    section_title TEXT,
    section_path JSONB NOT NULL DEFAULT '[]'::jsonb,
    extraction_method TEXT NOT NULL,
    ocr_languages TEXT,
    text TEXT NOT NULL,
    char_count INTEGER NOT NULL CHECK (char_count >= 0),
    embedding VECTOR(384) NOT NULL,
    embedding_model TEXT NOT NULL,
    embedding_revision CHAR(40) NOT NULL,
    embedding_fake_models BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS schemeguide_chunks_embedding_hnsw_idx
    ON schemeguide_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS schemeguide_chunks_source_id_idx
    ON schemeguide_chunks (source_id);
CREATE INDEX IF NOT EXISTS schemeguide_chunks_review_status_idx
    ON schemeguide_chunks (review_status);

