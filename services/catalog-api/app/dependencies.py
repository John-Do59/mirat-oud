"""FastAPI dependency injection providers for Mir'at Oud Catalog API."""

from __future__ import annotations

from fastapi import HTTPException, Request, status

from app.metrics import CatalogMetrics
from app.services.cache import RedisCache
from app.services.catalog_repo import DuckDBCatalogRepository
from app.services.ml_client import MLServiceClient


def get_catalog_repo(request: Request) -> DuckDBCatalogRepository:
    repo: DuckDBCatalogRepository | None = getattr(request.app.state, "catalog_repo", None)
    if repo is None or not repo.is_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="DuckDB catalog warehouse is not ready.",
        )
    return repo


def get_cache(request: Request) -> RedisCache:
    return request.app.state.cache


def get_ml_client(request: Request) -> MLServiceClient:
    return request.app.state.ml_client


def get_metrics(request: Request) -> CatalogMetrics:
    return request.app.state.metrics
