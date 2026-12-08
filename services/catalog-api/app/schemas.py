"""Pydantic v2 request and response schemas for Mir'at Oud Catalog API."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

OlfactoryFamily = Literal[
    "amber_oriental",
    "woody_spicy",
    "floral_powdery",
    "fresh_citrus",
    "gourmand",
]

ConcentrationType = Literal[
    "extrait",
    "oil_attar",
    "elixir",
    "edp_intense",
    "parfum",
    "edp",
    "edt",
    "edc",
    "mist",
    "unknown",
]


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    version: str
    duckdb_ready: bool
    redis_connected: bool
    catalog_count: int
    timestamp: datetime


class AccordItem(BaseModel):
    name: str
    strength: float = Field(..., ge=0.0, le=100.0)


class NoteItem(BaseModel):
    name: str
    slug: str
    weight: float = Field(..., ge=0.0, le=100.0)
    asset_path: str


class OlfactoryPyramid(BaseModel):
    has_tiered_notes: bool
    notes_voted: bool
    top: list[NoteItem] = Field(default_factory=list)
    middle: list[NoteItem] = Field(default_factory=list)
    base: list[NoteItem] = Field(default_factory=list)
    flat: list[NoteItem] = Field(default_factory=list)


class SeasonProfile(BaseModel):
    winter_pct: float | None = None
    spring_pct: float | None = None
    summer_pct: float | None = None
    autumn_pct: float | None = None
    dominant_season: str | None = None
    day_pct: float | None = None
    night_pct: float | None = None
    dominant_daypart: str | None = None
    season_votes: int = 0


class CommunityMetrics(BaseModel):
    rating_score: float | None = None
    rating_votes: int = 0
    longevity_score: float | None = None
    longevity_votes: int = 0
    sillage_score: float | None = None
    sillage_votes: int = 0
    price_value_score: float | None = None
    price_value_votes: int = 0
    popularity_magnitude: int = 0


class PerfumeSummary(BaseModel):
    perfume_id: str
    slug: str
    name: str
    brand: str
    year: int | None = None
    gender: str
    concentration_type: ConcentrationType = "unknown"
    is_oriental_house: bool
    olfactory_family: OlfactoryFamily
    top_accords: list[str] = Field(default_factory=list)
    rating_score: float | None = None
    rating_votes: int = 0
    longevity_score: float | None = None
    sillage_score: float | None = None
    dominant_season: str | None = None
    popularity_magnitude: int = 0


class PerfumeDetail(BaseModel):
    perfume_id: str
    slug: str
    name: str
    brand: str
    collection: str | None = None
    year: int | None = None
    gender: str
    concentration_type: ConcentrationType = "unknown"
    perfumers: str = ""
    description: str = ""
    source: str
    is_oriental_house: bool
    olfactory_family: OlfactoryFamily
    accords: list[AccordItem] = Field(default_factory=list)
    pyramid: OlfactoryPyramid
    community: CommunityMetrics
    seasonality: SeasonProfile


class PaginatedPerfumesResponse(BaseModel):
    query: str | None = None
    total: int
    limit: int
    offset: int
    items: list[PerfumeSummary]


class OrientalHouseSummary(BaseModel):
    brand: str
    brand_normalized: str
    perfume_count: int
    avg_rating: float | None = None
    avg_longevity: float | None = None
    avg_sillage: float | None = None
    total_popularity: int = 0


class NoteCatalogItem(BaseModel):
    note_name: str
    note_slug: str
    perfume_count: int
    top_count: int
    middle_count: int
    base_count: int
    primary_tier: str
    asset_path: str


class FamilyDistributionItem(BaseModel):
    olfactory_family: OlfactoryFamily
    perfume_count: int
    oriental_count: int
    avg_longevity: float | None = None
    avg_sillage: float | None = None


class EnrichedDupeItem(BaseModel):
    perfume_id: str
    slug: str
    name: str
    brand: str
    year: int | None = None
    gender: str
    concentration_type: ConcentrationType = "unknown"
    olfactory_family: OlfactoryFamily
    similarity_score: float = Field(..., ge=0.0, le=1.0)
    shared_notes: list[str] = Field(default_factory=list)
    shared_accords: list[str] = Field(default_factory=list)
    rating_score: float | None = None
    longevity_score: float | None = None
    sillage_score: float | None = None
    community_validated: bool = False
    community_up_votes: int = 0
    community_approval_ratio: float | None = None


class PerfumeDupesResponse(BaseModel):
    reference: PerfumeSummary
    dupes: list[EnrichedDupeItem]
    total_candidates_scanned: int
    cached: bool = False
