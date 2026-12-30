"""Mir'at Oud — ML Inference Service FastAPI application entrypoint."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware

from app.auth import SupabaseJWTVerifier
from app.config import Settings, get_settings
from app.metrics import MLServiceMetrics, PrometheusMiddleware
from app.routes import dupes, layering, predict
from app.schemas import MLHealthResponse
from app.services.cache import RedisCache
from app.services.dupe_engine import OrientalDupeEngine
from app.services.layering_engine import OrientalLayeringEngine
from app.services.performance_predictor import PerformancePredictor

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.ml_service")


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or get_settings()
    metrics = MLServiceMetrics(service_name=cfg.service_name)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        dupe_engine = OrientalDupeEngine(
            artifacts_dir=cfg.model_artifacts_dir,
            duckdb_path=cfg.duckdb_path,
        )
        dupe_engine.load()

        predictor = PerformancePredictor(
            artifacts_dir=cfg.model_artifacts_dir,
            duckdb_path=cfg.duckdb_path,
        )
        predictor.load()

        layering_engine = OrientalLayeringEngine(
            artifacts_dir=cfg.model_artifacts_dir,
            duckdb_path=cfg.duckdb_path,
        )
        layering_engine.load()

        cache = RedisCache(cfg.redis_url, default_ttl=cfg.cache_ttl_seconds)
        await cache.connect()

        jwt_verifier = SupabaseJWTVerifier(
            supabase_url=cfg.supabase_url,
            jwt_secret=cfg.supabase_jwt_secret,
            audience=cfg.supabase_jwt_audience,
        )

        app.state.settings = cfg
        app.state.dupe_engine = dupe_engine
        app.state.performance_predictor = predictor
        app.state.layering_engine = layering_engine
        app.state.cache = cache
        app.state.jwt_verifier = jwt_verifier
        app.state.metrics = metrics

        metrics.set_component_ready("similarity_v3", dupe_engine.is_ready)
        metrics.set_component_ready("reranker_v4", dupe_engine.reranker_ready)
        metrics.set_component_ready("performance_catboost_v3", predictor.is_ready)
        metrics.set_component_ready("layering_v1", layering_engine.is_ready)
        metrics.set_component_ready("duckdb", predictor.duckdb_ready)
        metrics.set_component_ready("redis", await cache.is_healthy())
        metrics.oriental_candidates_indexed.set(float(dupe_engine.oriental_candidates_count))
        logger.info("ML Inference Service startup complete.")

        try:
            yield
        finally:
            await cache.close()
            layering_engine.close()
            predictor.close()
            dupe_engine.close()
            logger.info("ML Inference Service shutdown complete.")

    app = FastAPI(
        title="Mir'at Oud — ML Inference Service",
        description=(
            "Sub-millisecond Oriental dupe similarity engine and CatBoost + exact TreeSHAP "
            "performance predictor for Mir'at Oud (مِرْآة العُود)."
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

    @app.get("/health", response_model=MLHealthResponse, tags=["Health"])
    async def health_check() -> MLHealthResponse:
        engine: OrientalDupeEngine = app.state.dupe_engine
        predictor: PerformancePredictor = app.state.performance_predictor
        layering_engine: OrientalLayeringEngine = app.state.layering_engine
        cache: RedisCache = app.state.cache
        redis_ok = await cache.is_healthy()
        metrics.set_component_ready("similarity_v3", engine.is_ready)
        metrics.set_component_ready("reranker_v4", engine.reranker_ready)
        metrics.set_component_ready("performance_catboost_v3", predictor.is_ready)
        metrics.set_component_ready("layering_v1", layering_engine.is_ready)
        metrics.set_component_ready("duckdb", predictor.duckdb_ready)
        metrics.set_component_ready("redis", redis_ok)
        all_ready = engine.is_ready and predictor.is_ready
        return MLHealthResponse(
            status="ok" if all_ready else "degraded",
            service=cfg.service_name,
            version=cfg.service_version,
            artifacts_dir=str(cfg.model_artifacts_dir),
            similarity_ready=engine.is_ready,
            reranker_ready=engine.reranker_ready,
            performance_ready=predictor.is_ready,
            layering_ready=layering_engine.is_ready,
            duckdb_ready=predictor.duckdb_ready,
            redis_connected=redis_ok,
            oriental_candidates_count=engine.oriental_candidates_count,
            timestamp=datetime.now(timezone.utc),
        )

    @app.get("/metrics", tags=["Observability"], include_in_schema=False)
    async def prometheus_metrics() -> Response:
        payload, content_type = metrics.render()
        return Response(content=payload, media_type=content_type)

    app.include_router(dupes.router)
    app.include_router(predict.router)
    app.include_router(layering.router)
    return app


app = create_app()
