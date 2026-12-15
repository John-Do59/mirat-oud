"""Mir'at Oud — Catalog API FastAPI application entrypoint."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware

from app.auth import SupabaseJWTVerifier
from app.config import Settings, get_settings
from app.metrics import CatalogMetrics, PrometheusMiddleware
from app.routes import auth, perfumes, taxonomy
from app.schemas import HealthResponse
from app.services.cache import RedisCache
from app.services.catalog_repo import DuckDBCatalogRepository
from app.services.ml_client import MLServiceClient

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.catalog_api")


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or get_settings()
    metrics = CatalogMetrics(service_name=cfg.service_name)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        repo = DuckDBCatalogRepository(cfg.duckdb_path)
        repo.connect()

        cache = RedisCache(cfg.redis_url, default_ttl=cfg.cache_ttl_seconds)
        await cache.connect()

        ml_client = MLServiceClient(cfg.ml_service_url, timeout_seconds=cfg.ml_http_timeout_seconds)
        await ml_client.start()

        jwt_verifier = SupabaseJWTVerifier(
            supabase_url=cfg.supabase_url,
            jwt_secret=cfg.supabase_jwt_secret,
            audience=cfg.supabase_jwt_audience,
        )

        app.state.settings = cfg
        app.state.catalog_repo = repo
        app.state.cache = cache
        app.state.ml_client = ml_client
        app.state.jwt_verifier = jwt_verifier
        app.state.metrics = metrics

        metrics.set_component_ready("duckdb", repo.is_ready)
        metrics.set_component_ready("redis", await cache.is_healthy())
        metrics.set_catalog_count(repo.catalog_count)
        logger.info("Catalog API startup complete.")

        try:
            yield
        finally:
            await ml_client.close()
            await cache.close()
            repo.close()
            logger.info("Catalog API shutdown complete.")

    app = FastAPI(
        title="Mir'at Oud — Catalog API",
        description=(
            "Search, fragrance olfactory profiles, Oriental houses taxonomy, and dupe "
            "orchestration backed by DuckDB Gold + Redis for Mir'at Oud (مِرْآة العُود)."
        ),
        version=cfg.service_version,
        lifespan=lifespan,
    )
    app.state.metrics = metrics

    app.add_middleware(PrometheusMiddleware, metrics=metrics)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.get("/health", response_model=HealthResponse, tags=["Health"])
    async def health_check() -> HealthResponse:
        repo: DuckDBCatalogRepository = app.state.catalog_repo
        cache: RedisCache = app.state.cache
        redis_ok = await cache.is_healthy()
        metrics.set_component_ready("duckdb", repo.is_ready)
        metrics.set_component_ready("redis", redis_ok)
        metrics.set_catalog_count(repo.catalog_count)
        status_str = "ok" if repo.is_ready else "degraded"
        return HealthResponse(
            status=status_str,
            service=cfg.service_name,
            version=cfg.service_version,
            duckdb_ready=repo.is_ready,
            redis_connected=redis_ok,
            catalog_count=repo.catalog_count,
            timestamp=datetime.now(timezone.utc),
        )

    @app.get("/metrics", tags=["Observability"], include_in_schema=False)
    async def prometheus_metrics() -> Response:
        payload, content_type = metrics.render()
        return Response(content=payload, media_type=content_type)

    app.include_router(auth.router)
    app.include_router(perfumes.router)
    app.include_router(taxonomy.router)
    return app


app = create_app()
