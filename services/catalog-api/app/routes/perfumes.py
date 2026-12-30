"""Perfume search, detail, featured, family stats, and dupe orchestration routes."""

from __future__ import annotations

import asyncio
import hashlib
import json
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
import re

from app.dependencies import get_cache, get_catalog_repo, get_metrics, get_ml_client
from app.metrics import CatalogMetrics
from app.schemas import (
    ConcentrationType,
    EnrichedDupeItem,
    FamilyDistributionItem,
    OlfactoryFamily,
    PaginatedPerfumesResponse,
    PerfumeDetail,
    PerfumeDupesResponse,
    PerfumeSummary,
    TrendingPerfumeItem,
    TrendingPerfumesResponse,
)
from app.services.cache import RedisCache
from app.services.catalog_repo import DuckDBCatalogRepository
from app.services.ml_client import MLServiceClient, MLServiceError

router = APIRouter(prefix="/api/v1/perfumes", tags=["Perfumes"])

_BOT_UA_RE = re.compile(
    r"(bot|crawler|spider|slurp|bingpreview|headless|lighthouse|pingdom|uptime|curl/|wget/|python-requests|go-http-client|scrapy|ahrefs|semrush|mj12bot|dotbot|bytespider)",
    re.IGNORECASE,
)


def _should_track_trending(request: Request) -> bool:
    """Skip anonymous trending increments for automated bots, crawlers, or explicit opt-out."""
    if request.headers.get("x-mirat-no-track", "").strip().lower() in {"1", "true", "yes"}:
        return False
    ua = request.headers.get("user-agent", "")
    return not bool(ua and _BOT_UA_RE.search(ua))


def _cache_key(prefix: str, payload: dict[str, object]) -> str:
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False)
    digest = hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]
    return f"catalog:{prefix}:{digest}"


@router.get(
    "/search",
    response_model=PaginatedPerfumesResponse,
    summary="Search and filter perfumes across the 140k+ catalog",
)
async def search_perfumes(
    q: str | None = Query(default=None, min_length=1, max_length=120, description="Perfume or brand search query"),
    olfactory_family: OlfactoryFamily | None = Query(default=None),
    is_oriental_house: bool | None = Query(default=None),
    gender: Literal["male", "female", "unisex"] | None = Query(default=None),
    concentration_type: ConcentrationType | None = Query(default=None),
    brand: str | None = Query(default=None, max_length=80),
    min_year: int | None = Query(default=None, ge=1700, le=2030),
    max_year: int | None = Query(default=None, ge=1700, le=2030),
    max_price_eur: float | None = Query(default=None, ge=5.0, le=1000.0),
    sort_by: Literal["popularity", "rating", "longevity", "sillage", "year"] = Query(default="popularity"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    repo: DuckDBCatalogRepository = Depends(get_catalog_repo),
    cache: RedisCache = Depends(get_cache),
    metrics: CatalogMetrics = Depends(get_metrics),
) -> PaginatedPerfumesResponse:
    if min_year is not None and max_year is not None and min_year > max_year:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="min_year cannot be greater than max_year.",
        )

    key = _cache_key(
        "search",
        {
            "q": q,
            "olfactory_family": olfactory_family,
            "is_oriental_house": is_oriental_house,
            "gender": gender,
            "concentration_type": concentration_type,
            "brand": brand,
            "min_year": min_year,
            "max_year": max_year,
            "max_price_eur": max_price_eur,
            "sort_by": sort_by,
            "limit": limit,
            "offset": offset,
        },
    )
    cached = await cache.get_json(key)
    if cached is not None:
        metrics.record_cache("search", hit=True)
        return PaginatedPerfumesResponse.model_validate(cached)
    metrics.record_cache("search", hit=False)

    result = await asyncio.to_thread(
        repo.search_perfumes,
        q=q,
        olfactory_family=olfactory_family,
        is_oriental_house=is_oriental_house,
        gender=gender,
        concentration_type=concentration_type,
        brand=brand,
        min_year=min_year,
        max_year=max_year,
        max_price_eur=max_price_eur,
        sort_by=sort_by,
        limit=limit,
        offset=offset,
    )
    await cache.set_json(key, result.model_dump(mode="json"))
    return result


@router.get(
    "/featured",
    response_model=list[PerfumeSummary],
    summary="Top popular perfumes (optionally filtered by family or Oriental houses)",
)
async def get_featured_perfumes(
    olfactory_family: OlfactoryFamily | None = Query(default=None),
    oriental_only: bool = Query(default=False),
    limit: int = Query(default=12, ge=1, le=50),
    repo: DuckDBCatalogRepository = Depends(get_catalog_repo),
    cache: RedisCache = Depends(get_cache),
) -> list[PerfumeSummary]:
    key = _cache_key(
        "featured",
        {"olfactory_family": olfactory_family, "oriental_only": oriental_only, "limit": limit},
    )
    cached = await cache.get_json(key)
    if cached is not None:
        return [PerfumeSummary.model_validate(item) for item in cached]

    res = await asyncio.to_thread(
        repo.search_perfumes,
        olfactory_family=olfactory_family,
        is_oriental_house=True if oriental_only else None,
        sort_by="popularity",
        limit=limit,
        offset=0,
    )
    await cache.set_json(key, [item.model_dump(mode="json") for item in res.items], ttl=600)
    return res.items


@router.get(
    "/trending",
    response_model=TrendingPerfumesResponse,
    summary="Anonymous weekly most-searched & compared perfumes (RGPD zero-PII)",
)
async def get_trending_perfumes(
    limit: int = Query(default=8, ge=1, le=20),
    oriental_only: bool = Query(default=False),
    repo: DuckDBCatalogRepository = Depends(get_catalog_repo),
    cache: RedisCache = Depends(get_cache),
    metrics: CatalogMetrics = Depends(get_metrics),
) -> TrendingPerfumesResponse:
    metrics.record_trending_event("trending_fetch")
    cache_key = _cache_key(
        "trending_v1",
        {"limit": limit, "oriental_only": oriental_only},
    )
    cached = await cache.get_json(cache_key)
    if cached is not None:
        metrics.record_cache("trending", hit=True)
        return TrendingPerfumesResponse.model_validate(cached)
    metrics.record_cache("trending", hit=False)

    ranked_pairs, period, source = await cache.get_trending_ids(limit=limit * 2)

    score_map = {pid: score for pid, score in ranked_pairs}
    live_summaries: list[PerfumeSummary] = []
    if ranked_pairs:
        fetched = await asyncio.to_thread(
            repo.get_perfumes_by_ids, [pid for pid, _ in ranked_pairs]
        )
        live_summaries = [
            item for item in fetched if (not oriental_only or item.is_oriental_house)
        ][:limit]

    seen_ids = {item.perfume_id for item in live_summaries}
    combined: list[tuple[PerfumeSummary, int]] = [
        (item, score_map.get(item.perfume_id, 0)) for item in live_summaries
    ]

    if len(combined) < limit:
        fallback_res = await asyncio.to_thread(
            repo.search_perfumes,
            is_oriental_house=True if oriental_only else None,
            sort_by="popularity",
            limit=limit + len(seen_ids),
            offset=0,
        )
        for item in fallback_res.items:
            if item.perfume_id not in seen_ids:
                combined.append((item, 0))
                seen_ids.add(item.perfume_id)
                if len(combined) >= limit:
                    break

    effective_source = source if live_summaries else "featured_fallback"
    items = [
        TrendingPerfumeItem(
            **summary.model_dump(),
            weekly_views=views,
            rank=idx + 1,
        )
        for idx, (summary, views) in enumerate(combined[:limit])
    ]
    response = TrendingPerfumesResponse(period=period, source=effective_source, items=items)
    await cache.set_json(cache_key, response.model_dump(mode="json"), ttl=45)
    return response


@router.get(
    "/families",
    response_model=list[FamilyDistributionItem],
    summary="Catalog distribution and average performance across the 5 olfactory families",
)
async def get_family_distribution(
    repo: DuckDBCatalogRepository = Depends(get_catalog_repo),
    cache: RedisCache = Depends(get_cache),
) -> list[FamilyDistributionItem]:
    key = "catalog:families:v1"
    cached = await cache.get_json(key)
    if cached is not None:
        return [FamilyDistributionItem.model_validate(item) for item in cached]

    items = await asyncio.to_thread(repo.get_family_distribution)
    await cache.set_json(key, [item.model_dump(mode="json") for item in items], ttl=1800)
    return items


@router.get(
    "/{perfume_id}",
    response_model=PerfumeDetail,
    summary="Retrieve full fragrance sheet (pyramid, accords, community scores, seasonality)",
)
async def get_perfume_detail(
    perfume_id: str,
    request: Request,
    repo: DuckDBCatalogRepository = Depends(get_catalog_repo),
    cache: RedisCache = Depends(get_cache),
    metrics: CatalogMetrics = Depends(get_metrics),
) -> PerfumeDetail:
    key = f"catalog:detail:{perfume_id}"
    cached = await cache.get_json(key)
    if cached is not None:
        metrics.record_cache("detail", hit=True)
        if _should_track_trending(request):
            await cache.increment_trending(perfume_id, weight=1.0)
            metrics.record_trending_event("detail_view")
        return PerfumeDetail.model_validate(cached)
    metrics.record_cache("detail", hit=False)

    detail = await asyncio.to_thread(repo.get_perfume_detail, perfume_id)
    if detail is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Perfume '{perfume_id}' not found.",
        )
    await cache.set_json(key, detail.model_dump(mode="json"), ttl=600)
    if _should_track_trending(request):
        await cache.increment_trending(perfume_id, weight=1.0)
        metrics.record_trending_event("detail_view")
    return detail


@router.get(
    "/{perfume_id}/dupes",
    response_model=PerfumeDupesResponse,
    summary="Retrieve top Oriental dupe alternatives for a reference perfume",
)
async def get_perfume_dupes(
    perfume_id: str,
    request: Request,
    limit: int = Query(default=10, ge=1, le=30),
    min_similarity: float = Query(default=0.0, ge=0.0, le=1.0),
    olfactory_family: OlfactoryFamily | None = Query(default=None),
    concentration_type: ConcentrationType | None = Query(default=None),
    max_price_eur: float | None = Query(default=None, ge=5.0, le=1000.0),
    repo: DuckDBCatalogRepository = Depends(get_catalog_repo),
    ml_client: MLServiceClient = Depends(get_ml_client),
    cache: RedisCache = Depends(get_cache),
    metrics: CatalogMetrics = Depends(get_metrics),
) -> PerfumeDupesResponse:
    key = _cache_key(
        "perfume_dupes_v4",
        {
            "perfume_id": perfume_id,
            "limit": limit,
            "min_similarity": min_similarity,
            "olfactory_family": olfactory_family,
            "concentration_type": concentration_type,
            "max_price_eur": max_price_eur,
        },
    )
    cached = await cache.get_json(key)
    if cached is not None:
        metrics.record_cache("perfume_dupes", hit=True)
        if _should_track_trending(request):
            await cache.increment_trending(perfume_id, weight=2.0)
            metrics.record_trending_event("dupe_lookup")
        cached["cached"] = True
        return PerfumeDupesResponse.model_validate(cached)
    metrics.record_cache("perfume_dupes", hit=False)

    reference = await asyncio.to_thread(repo.get_perfume_summary, perfume_id)
    if reference is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Reference perfume '{perfume_id}' not found.",
        )

    try:
        ml_payload = await ml_client.fetch_dupes(
            perfume_id=perfume_id,
            limit=limit,
            min_similarity=min_similarity,
            olfactory_family=olfactory_family,
            concentration_type=concentration_type,
            max_price_eur=max_price_eur,
        )
    except MLServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    response = PerfumeDupesResponse(
        reference=reference,
        dupes=[EnrichedDupeItem.model_validate(d) for d in ml_payload.get("dupes", [])],
        total_candidates_scanned=int(ml_payload.get("total_candidates_scanned", 0)),
        reranked=bool(ml_payload.get("reranked", False)),
        cached=False,
    )
    await cache.set_json(key, response.model_dump(mode="json"), ttl=600)
    if _should_track_trending(request):
        await cache.increment_trending(perfume_id, weight=2.0)
        metrics.record_trending_event("dupe_lookup")
    return response
