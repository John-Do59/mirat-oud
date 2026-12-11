"""Oriental dupe similarity endpoint (`/api/v1/dupes/{perfume_id}`)."""

from __future__ import annotations

import asyncio
import time

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.dependencies import get_cache, get_dupe_engine, get_metrics
from app.metrics import MLServiceMetrics
from app.schemas import ConcentrationType, DupeSearchResponse, OlfactoryFamily
from app.services.cache import RedisCache
from app.services.dupe_engine import OrientalDupeEngine

router = APIRouter(prefix="/api/v1/dupes", tags=["Dupes"])


@router.get(
    "/{perfume_id}",
    response_model=DupeSearchResponse,
    summary="Find top Oriental dupe alternatives for a perfume via Two-Stage Similarity + LambdaRank",
)
async def get_oriental_dupes(
    perfume_id: str,
    limit: int = Query(default=10, ge=1, le=30),
    min_similarity: float = Query(default=0.0, ge=0.0, le=1.0),
    olfactory_family: OlfactoryFamily | None = Query(default=None),
    concentration_type: ConcentrationType | None = Query(default=None),
    max_price_eur: float | None = Query(default=None, ge=5.0, le=1000.0),
    engine: OrientalDupeEngine = Depends(get_dupe_engine),
    cache: RedisCache = Depends(get_cache),
    metrics: MLServiceMetrics = Depends(get_metrics),
) -> DupeSearchResponse:
    cache_key = (
        f"ml:dupes:v3:{perfume_id}:{limit}:{min_similarity:.2f}:"
        f"{olfactory_family or 'all'}:{concentration_type or 'all'}:{max_price_eur or 'any'}"
    )
    cached = await cache.get_json(cache_key)
    if cached is not None:
        cached["cached"] = True
        parsed = DupeSearchResponse.model_validate(cached)
        metrics.record_cache("dupes", hit=True)
        top1 = parsed.dupes[0].similarity_score if parsed.dupes else None
        metrics.record_dupe_inference(
            duration_seconds=None,
            cached=True,
            status="ok",
            reranked=parsed.reranked,
            top1_score=top1,
        )
        return parsed

    metrics.record_cache("dupes", hit=False)
    t0 = time.perf_counter()
    result = await asyncio.to_thread(
        engine.find_dupes,
        perfume_id=perfume_id,
        limit=limit,
        min_similarity=min_similarity,
        olfactory_family=olfactory_family,
        concentration_type=concentration_type,
        max_price_eur=max_price_eur,
    )
    elapsed = time.perf_counter() - t0
    if result is None:
        metrics.record_dupe_inference(
            duration_seconds=elapsed,
            cached=False,
            status="not_found",
            reranked=engine.reranker_ready,
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Perfume '{perfume_id}' not found in similarity corpus.",
        )

    top1 = result.dupes[0].similarity_score if result.dupes else None
    metrics.record_dupe_inference(
        duration_seconds=elapsed,
        cached=False,
        status="ok",
        reranked=result.reranked,
        top1_score=top1,
    )
    await cache.set_json(cache_key, result.model_dump(mode="json"))
    return result
