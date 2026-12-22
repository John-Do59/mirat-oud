"""FastAPI dependency injection providers for Mir'at Oud ML Service."""

from __future__ import annotations

from fastapi import HTTPException, Request, status

from app.metrics import MLServiceMetrics
from app.services.cache import RedisCache
from app.services.dupe_engine import OrientalDupeEngine
from app.services.layering_engine import OrientalLayeringEngine
from app.services.performance_predictor import PerformancePredictor


def get_dupe_engine(request: Request) -> OrientalDupeEngine:
    engine: OrientalDupeEngine | None = getattr(request.app.state, "dupe_engine", None)
    if engine is None or not engine.is_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Oriental dupe similarity artifacts are not loaded.",
        )
    return engine


def get_performance_predictor(request: Request) -> PerformancePredictor:
    predictor: PerformancePredictor | None = getattr(
        request.app.state, "performance_predictor", None
    )
    if predictor is None or not predictor.is_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="CatBoost performance artifacts are not loaded.",
        )
    return predictor


def get_layering_engine(request: Request) -> OrientalLayeringEngine:
    engine: OrientalLayeringEngine | None = getattr(request.app.state, "layering_engine", None)
    if engine is None or not engine.is_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Oriental layering NPMI artifacts are not loaded.",
        )
    return engine


def get_cache(request: Request) -> RedisCache:
    return request.app.state.cache


def get_metrics(request: Request) -> MLServiceMetrics:
    return request.app.state.metrics
