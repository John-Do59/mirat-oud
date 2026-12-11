"""CatBoost + TreeSHAP performance prediction endpoints (`/api/v1/predict/performance`)."""

from __future__ import annotations

import asyncio
import hashlib
import json

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import AuthenticatedUser, get_current_user
from app.dependencies import get_cache, get_performance_predictor
from app.schemas import PerformancePredictRequest, PerformancePredictResponse
from app.services.cache import RedisCache
from app.services.performance_predictor import PerformancePredictor

router = APIRouter(prefix="/api/v1/predict", tags=["Performance Prediction"])


def _request_cache_key(payload: PerformancePredictRequest) -> str:
    raw = json.dumps(payload.model_dump(mode="json"), sort_keys=True, ensure_ascii=False)
    digest = hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]
    return f"ml:perf:{digest}"


async def _execute_prediction(
    payload: PerformancePredictRequest,
    predictor: PerformancePredictor,
    cache: RedisCache,
) -> PerformancePredictResponse:
    key = _request_cache_key(payload)
    cached = await cache.get_json(key)
    if cached is not None:
        cached["cached"] = True
        return PerformancePredictResponse.model_validate(cached)

    result = await asyncio.to_thread(predictor.predict, payload)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Perfume '{payload.perfume_id}' not found in DuckDB catalog.",
        )

    await cache.set_json(key, result.model_dump(mode="json"))
    return result


@router.post(
    "/performance",
    response_model=PerformancePredictResponse,
    summary="Predict longevity, sillage, seasonality, and SHAP drivers for a custom formula (Supabase JWT required)",
)
async def predict_performance(
    payload: PerformancePredictRequest,
    _current_user: AuthenticatedUser = Depends(get_current_user),
    predictor: PerformancePredictor = Depends(get_performance_predictor),
    cache: RedisCache = Depends(get_cache),
) -> PerformancePredictResponse:
    return await _execute_prediction(payload=payload, predictor=predictor, cache=cache)


@router.get(
    "/performance/{perfume_id}",
    response_model=PerformancePredictResponse,
    summary="Predict performance and SHAP drivers for an existing catalog perfume by ID",
)
async def predict_performance_by_id(
    perfume_id: str,
    top_shap_drivers: int = Query(default=8, ge=3, le=20),
    predictor: PerformancePredictor = Depends(get_performance_predictor),
    cache: RedisCache = Depends(get_cache),
) -> PerformancePredictResponse:
    payload = PerformancePredictRequest(
        perfume_id=perfume_id,
        top_shap_drivers=top_shap_drivers,
    )
    return await _execute_prediction(payload=payload, predictor=predictor, cache=cache)
