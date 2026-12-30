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


PriceConfidence = Literal["high", "medium", "none"]
CuratedMatchGrade = Literal["exact_clone", "close_twist", "inspired_by"]
AutoFidelityTier = Literal["very_close", "close_interpretation", "creative_twist"]


class PyramidTierDiff(BaseModel):
    match_pct: int | None = Field(default=None, ge=0, le=100)
    shared: list[str] = Field(default_factory=list)
    extra: list[str] = Field(default_factory=list)
    missing: list[str] = Field(default_factory=list)


class PyramidComparison(BaseModel):
    has_tiered_comparison: bool = False
    top: PyramidTierDiff = Field(default_factory=PyramidTierDiff)
    heart: PyramidTierDiff = Field(default_factory=PyramidTierDiff)
    base: PyramidTierDiff = Field(default_factory=PyramidTierDiff)


class PriceEstimate(BaseModel):
    estimated_price_eur: float | None = None
    price_per_100ml_eur: float | None = None
    price_min_eur: float | None = None
    price_max_eur: float | None = None
    sample_count: int = 0
    confidence: PriceConfidence = "none"


class PriceComparison(BaseModel):
    reference_price_100ml_eur: float | None = None
    dupe_price_100ml_eur: float | None = None
    price_ratio: float | None = None
    estimated_savings_eur: float | None = None
    savings_pct: float | None = None
    confidence: PriceConfidence = "none"


class NoteItem(BaseModel):
    name: str
    slug: str
    weight: float = Field(..., ge=0.0, le=100.0)
    asset_path: str
    canonical_id: str | None = None
    label_fr: str | None = None
    facet_fr: str | None = None
    olfactory_family: OlfactoryFamily | None = None
    orb_color_hex: str | None = None
    material_origin: str | None = None
    scent_description: str | None = None


class NoteMoleculeItem(BaseModel):
    canonical_id: str
    label_fr: str
    olfactory_family: OlfactoryFamily | None = None
    default_tier: str = "middle"
    volatility_score: float = Field(..., ge=0.0, le=1.0)
    pubchem_cid: int
    molecule_name: str
    inchikey: str | None = None
    cas_number: str | None = None
    pyrfume_descriptors: str | None = None
    molecular_formula: str | None = None
    molecular_weight: float | None = None
    xlogp: float | None = None
    tpsa: float | None = None
    source: str = "PubChem PUG-REST (NIH) + Pyrfume (GoodScents)"


class HouseMetadata(BaseModel):
    brand_normalized: str
    house_id: str
    house_name: str
    country: str | None = None
    founded_year: int | None = None
    house_type: str | None = None
    portrait: str | None = None
    scento_perfume_count: int = 0
    attribution: str = "Scento (CC BY 4.0)"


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
    pricing: PriceEstimate | None = None


class TrendingPerfumeItem(PerfumeSummary):
    weekly_views: int = Field(default=0, ge=0)
    rank: int = Field(..., ge=1)


class TrendingPerfumesResponse(BaseModel):
    period: str
    source: Literal["live_redis", "live_memory", "featured_fallback"]
    items: list[TrendingPerfumeItem] = Field(default_factory=list)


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
    pricing: PriceEstimate | None = None
    house_metadata: HouseMetadata | None = None
    note_molecules: list[NoteMoleculeItem] = Field(default_factory=list)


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
    canonical_id: str | None = None
    label_fr: str | None = None
    facet_fr: str | None = None
    olfactory_family: OlfactoryFamily | None = None
    orb_color_hex: str | None = None
    material_origin: str | None = None
    material_family: str | None = None
    scent_description: str | None = None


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
    rerank_score: float | None = None
    shared_notes: list[str] = Field(default_factory=list)
    extra_notes: list[str] = Field(default_factory=list)
    missing_notes: list[str] = Field(default_factory=list)
    shared_accords: list[str] = Field(default_factory=list)
    auto_fidelity_tier: AutoFidelityTier | None = None
    pyramid_comparison: PyramidComparison | None = None
    rating_score: float | None = None
    longevity_score: float | None = None
    sillage_score: float | None = None
    community_validated: bool = False
    community_up_votes: int = 0
    community_approval_ratio: float | None = None
    curated_grade: CuratedMatchGrade | None = None
    price_per_100ml_eur: float | None = None
    price_confidence: PriceConfidence = "none"
    pricing_comparison: PriceComparison | None = None


class PerfumeDupesResponse(BaseModel):
    reference: PerfumeSummary
    dupes: list[EnrichedDupeItem]
    total_candidates_scanned: int
    reranked: bool = False
    cached: bool = False
