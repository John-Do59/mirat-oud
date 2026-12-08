"""Configuration settings for the Mir'at Oud Catalog API service."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-driven settings for catalog-api."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    service_name: str = "catalog-api"
    service_version: str = "0.2.0"
    allowed_origins: str = "http://localhost:3000,http://localhost:8080"
    duckdb_path: Path = Path("/data/mirat_oud.duckdb")
    redis_url: str = "redis://redis:6379/0"
    ml_service_url: str = "http://ml-service:8002"
    supabase_url: str = ""
    supabase_jwt_secret: str = ""
    supabase_jwt_audience: str = "authenticated"
    cache_ttl_seconds: int = 300
    ml_http_timeout_seconds: float = 10.0

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
