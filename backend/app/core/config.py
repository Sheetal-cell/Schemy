from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", "../.env"), extra="ignore")
    app_name: str = "SchemeGuide"
    app_env: str = "local"
    api_v1_prefix: str = "/api/v1"
    mock_mode: bool = True
    database_url: str = (
        "postgresql+psycopg://schemeguide:schemeguide_dev@localhost:5432/schemeguide"
    )
    llm_provider: str = "fake"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5:7b"
    ollama_timeout_seconds: int = 60
    gemini_api_key: SecretStr | None = None
    gemini_model: str = "gemini-2.0-flash"
    gemini_timeout_seconds: int = 30
    max_llm_calls: int = 6
    max_output_tokens: int = 600
    request_wall_time_seconds: float = 20.0
    slot_turn_limit: int = 5
    daily_token_budget: int = 100_000
    pdf_max_file_size_bytes: int = Field(default=15 * 1024 * 1024, gt=0)
    pdf_max_pages: int = Field(default=100, gt=0)
    pdf_max_extracted_text_chars: int = Field(default=2_000_000, gt=0)
    pdf_max_sessions: int = Field(default=16, gt=0)
    pdf_session_ttl_seconds: int = Field(default=1800, gt=0)
    google_client_id: str | None = None
    google_client_secret: SecretStr | None = None
    google_oauth_redirect_uri: str | None = None
    frontend_origin: str = "http://localhost:5173"
    auth_session_ttl_seconds: int = Field(default=86400, gt=0)
    auth_cookie_secure: bool = False
    embedding_provider: str = "sentence_transformers"
    embedding_model: str = "intfloat/multilingual-e5-small"
    embedding_dim: int = 384
    reranker_model: str = "BAAI/bge-reranker-v2-m3"


settings = Settings()
