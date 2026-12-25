"""Taxonomy routes: canonical notes catalog and Oriental fragrance houses."""

from __future__ import annotations

import asyncio
from typing import Literal

from fastapi import APIRouter, Depends, Query

from app.dependencies import get_cache, get_catalog_repo
from app.schemas import HouseMetadata, NoteCatalogItem, NoteMoleculeItem, OrientalHouseSummary
from app.services.cache import RedisCache
from app.services.catalog_repo import DuckDBCatalogRepository

router = APIRouter(prefix="/api/v1", tags=["Taxonomy"])


@router.get(
    "/houses/oriental",
    response_model=list[OrientalHouseSummary],
    summary="List Oriental fragrance houses with catalog size and average performance",
)
async def list_oriental_houses(
    q: str | None = Query(default=None, min_length=1, max_length=60),
    limit: int = Query(default=30, ge=1, le=100),
    repo: DuckDBCatalogRepository = Depends(get_catalog_repo),
    cache: RedisCache = Depends(get_cache),
) -> list[OrientalHouseSummary]:
    key = f"catalog:houses:{q or 'all'}:{limit}"
    cached = await cache.get_json(key)
    if cached is not None:
        return [OrientalHouseSummary.model_validate(item) for item in cached]

    items = await asyncio.to_thread(repo.get_oriental_houses, q=q, limit=limit)
    await cache.set_json(key, [item.model_dump(mode="json") for item in items], ttl=1800)
    return items


@router.get(
    "/notes",
    response_model=list[NoteCatalogItem],
    summary="Search canonical fragrance notes with pyramid frequencies and asset paths",
)
async def list_notes(
    q: str | None = Query(default=None, min_length=1, max_length=60),
    primary_tier: Literal["top", "middle", "base"] | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    repo: DuckDBCatalogRepository = Depends(get_catalog_repo),
    cache: RedisCache = Depends(get_cache),
) -> list[NoteCatalogItem]:
    key = f"catalog:notes:{q or 'all'}:{primary_tier or 'all'}:{limit}"
    cached = await cache.get_json(key)
    if cached is not None:
        return [NoteCatalogItem.model_validate(item) for item in cached]

    items = await asyncio.to_thread(
        repo.get_notes_catalog,
        q=q,
        primary_tier=primary_tier,
        limit=limit,
    )
    await cache.set_json(key, [item.model_dump(mode="json") for item in items], ttl=1800)
    return items


@router.get(
    "/notes/molecules",
    response_model=list[NoteMoleculeItem],
    summary="List PubChem PUG-REST + Pyrfume reference aroma molecules for canonical note concepts",
)
async def list_note_molecules(
    q: str | None = Query(default=None, min_length=1, max_length=60),
    default_tier: Literal["top", "middle", "base"] | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=150),
    repo: DuckDBCatalogRepository = Depends(get_catalog_repo),
    cache: RedisCache = Depends(get_cache),
) -> list[NoteMoleculeItem]:
    key = f"catalog:note_molecules:{q or 'all'}:{default_tier or 'all'}:{limit}"
    cached = await cache.get_json(key)
    if cached is not None:
        return [NoteMoleculeItem.model_validate(item) for item in cached]

    items = await asyncio.to_thread(
        repo.get_note_molecules,
        q=q,
        default_tier=default_tier,
        limit=limit,
    )
    await cache.set_json(key, [item.model_dump(mode="json") for item in items], ttl=1800)
    return items


@router.get(
    "/houses/metadata",
    response_model=list[HouseMetadata],
    summary="List Scento (CC BY 4.0) fragrance house metadata (country, founded year, portrait)",
)
async def list_houses_metadata(
    q: str | None = Query(default=None, min_length=1, max_length=60),
    country: str | None = Query(default=None, min_length=1, max_length=60),
    limit: int = Query(default=50, ge=1, le=200),
    repo: DuckDBCatalogRepository = Depends(get_catalog_repo),
    cache: RedisCache = Depends(get_cache),
) -> list[HouseMetadata]:
    key = f"catalog:houses_meta:{q or 'all'}:{country or 'all'}:{limit}"
    cached = await cache.get_json(key)
    if cached is not None:
        return [HouseMetadata.model_validate(item) for item in cached]

    items = await asyncio.to_thread(
        repo.get_houses_metadata,
        q=q,
        country=country,
        limit=limit,
    )
    await cache.set_json(key, [item.model_dump(mode="json") for item in items], ttl=1800)
    return items
