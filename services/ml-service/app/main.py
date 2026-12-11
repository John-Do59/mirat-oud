"""Mir'at Oud — ML Inference Service FastAPI application entrypoint."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth import SupabaseJWTVerifier
from app.config import Settings, get_settings
from app.routes import dupes, predict
from app.schemas import MLHealthResponse
from app.services.cache import RedisCache
from app.services.dupe_engine import OrientalDupeEngine
from app.services.performance_predictor import PerformancePredictor

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.ml_service")


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or get_settings()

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
        app.state.cache = cache
        app.state.jwt_verifier = jwt_verifier
        logger.info("ML Inference Service startup complete.")

        try:
            yield
        finally:
            await cache.close()
            predictor.close()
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

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", response_model=MLHealthResponse, tags=["Health"])
    async def health_check() -> MLHealthResponse:
        engine: OrientalDupeEngine = app.state.dupe_engine
        predictor: PerformancePredictor = app.state.performance_predictor
        cache: RedisCache = app.state.cache
        redis_ok = await cache.is_healthy()
        all_ready = engine.is_ready and predictor.is_ready
        return MLHealthResponse(
            status="ok" if all_ready else "degraded",
            service=cfg.service_name,
            version=cfg.service_version,
            artifacts_dir=str(cfg.model_artifacts_dir),
            similarity_ready=engine.is_ready,
            reranker_ready=engine.reranker_ready,
            performance_ready=predictor.is_ready,
            duckdb_ready=predictor.duckdb_ready,
            redis_connected=redis_ok,
            oriental_candidates_count=engine.oriental_candidates_count,
            timestamp=datetime.now(timezone.utc),
        )

    app.include_router(dupes.router)
    app.include_router(predict.router)
    return app


app = create_app()
