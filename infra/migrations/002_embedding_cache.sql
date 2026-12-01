-- Persistent, model-scoped cache for real passage embeddings.
-- Revision and dimension are stored to prevent reuse across incompatible weights.
CREATE TABLE IF NOT EXISTS embedding_cache (
    sha256 CHAR(64) NOT NULL,
    model TEXT NOT NULL,
    model_revision CHAR(40) NOT NULL,
    dimension INTEGER NOT NULL CHECK (dimension > 0),
    vector VECTOR(384) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (sha256, model, model_revision, dimension)
);
CREATE INDEX IF NOT EXISTS embedding_cache_model_idx
    ON embedding_cache (model, model_revision);
