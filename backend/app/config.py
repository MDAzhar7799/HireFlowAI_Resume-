from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "sqlite:///./hireflow.db"
    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: str = ""
    qdrant_collection: str = "hireflow_docs"
    llm_provider: str = "gemini"
    gemini_api_key: str = ""
    google_api_key: str = ""
    openai_api_key: str = ""
    embedding_model: str = "all-MiniLM-L6-v2"
    upload_dir: str = "./uploads"
    cors_origins: str = "http://localhost:3000"


settings = Settings()
