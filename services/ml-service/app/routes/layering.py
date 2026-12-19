"""Unsupervised NPMI Oriental Layering Simulator & Partner Suggestions (`/api/v1/layering`)."""

from __future__ import annotations

import asyncio
import hashlib
import json

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import AuthenticatedUser, get_current_user
from app.dependencies import (
    get_cache,
    get_layering_engine,
    get_metrics,
    get_performance_predictor,
)
from app.metrics import MLServiceMetrics
from app.schemas import (
    LayeringSimulateRequest,
    LayeringSimulateResponse,
    LayeringSuggestionsResponse,
)
from app.services.cache import RedisCache
from app.services.layering_engine import OrientalLayeringEngine
from app.services.performance_predictor import PerformancePredictor

router = APIRouter(prefix="/api/v1/layering", tags=["Oriental Layering Simulator"])


def _cache_key(prefix: str, payload: dict[str, object]) -> str:
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False)
    digest = hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]
    return f"ml:{prefix}:{digest}"


@router.post(
    "/simulate",
    response_model=LayeringSimulateResponse,
    summary="Simulate an Oriental perfume layering duo (NPMI harmony + CatBoost/TreeSHAP counterfactual prediction; Supabase JWT required)",
)
async def simulate_layering(
    payload: LayeringSimulateRequest,
    _current_user: AuthenticatedUser = Depends(get_current_user),
    engine: OrientalLayeringEngine = Depends(get_layering_engine),
    predictor: PerformancePredictor = Depends(get_performance_predictor),
    cache: RedisCache = Depends(get_cache),
    metrics: MLServiceMetrics = Depends(get_metrics),
) -> LayeringSimulateResponse:
    key = _cache_key("layering_sim", payload.model_dump(mode="json"))
    cached = await cache.get_json(key)
    if cached is not None:
        metrics.record_cache("layering_simulate", hit=True)
        return LayeringSimulateResponse.model_validate(cached)

    metrics.record_cache("layering_simulate", hit=False)
    try:
        result = await asyncio.to_thread(engine.simulate, payload, predictor)
    except KeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc

    await cache.set_json(key, result.model_dump(mode="json"))
    return result


@router.get(
    "/suggest/{perfume_id}",
    response_model=LayeringSuggestionsResponse,
    summary="Suggest top complementary Oriental layering partners for a given perfume ID",
)
async def suggest_layering_partners(
    perfume_id: str,
    limit: int = Query(default=5, ge=1, le=10),
    prefer_attar_or_extrait: bool = Query(default=False),
    engine: OrientalLayeringEngine = Depends(get_layering_engine),
    cache: RedisCache = Depends(get_cache),
    metrics: MLServiceMetrics = Depends(get_metrics),
) -> LayeringSuggestionsResponse:
    key = _cache_key(
        "layering_suggest",
        {
            "perfume_id": perfume_id,
            "limit": limit,
            "prefer_attar_or_extrait": prefer_attar_or_extrait,
        },
    )
    cached = await cache.get_json(key)
    if cached is not None:
        metrics.record_cache("layering_suggest", hit=True)
        return LayeringSuggestionsResponse.model_validate(cached)

    metrics.record_cache("layering_suggest", hit=False)
    try:
        result = await asyncio.to_thread(
            engine.suggest_partners,
            perfume_id,
            limit=limit,
            prefer_attar_or_extrait=prefer_attar_or_extrait,
        )
    except KeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc

    await cache.set_json(key, result.model_dump(mode="json"), ttl=600)
    return result
