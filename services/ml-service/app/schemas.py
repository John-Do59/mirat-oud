"""Pydantic v2 request and response schemas for Mir'at Oud ML Inference Service."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator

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


class MLHealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    version: str
    artifacts_dir: str
    similarity_ready: bool
    reranker_ready: bool = False
    performance_ready: bool
    duckdb_ready: bool
    redis_connected: bool
    oriental_candidates_count: int
    timestamp: datetime


PriceConfidence = Literal["high", "medium", "none"]
CuratedMatchGrade = Literal["exact_clone", "close_twist", "inspired_by"]


class PriceComparison(BaseModel):
    reference_price_100ml_eur: float | None = None
    dupe_price_100ml_eur: float | None = None
    price_ratio: float | None = None
    estimated_savings_eur: float | None = None
    savings_pct: float | None = None
    confidence: PriceConfidence = "none"


class DupeItem(BaseModel):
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
    shared_accords: list[str] = Field(default_factory=list)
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


class DupeSearchResponse(BaseModel):
    reference_perfume_id: str
    dupes: list[DupeItem]
    total_candidates_scanned: int
    reranked: bool = False
    inference_ms: float
    cached: bool = False


class PerformancePredictRequest(BaseModel):
    """Predict performance either for an existing `perfume_id` or a custom olfactory formula."""

    perfume_id: str | None = Field(
        default=None,
        description="Existing catalog perfume_id. When provided, its pyramid & accords are loaded from DuckDB.",
    )
    olfactory_family: OlfactoryFamily = Field(default="amber_oriental")
    gender: Literal["male", "female", "unisex"] = Field(default="unisex")
    concentration_type: ConcentrationType = Field(
        default="unknown",
        description="Fragrance concentration (extrait, oil_attar, elixir, edp_intense, parfum, edp, edt, edc, mist, unknown).",
    )
    brand: str | None = Field(
        default=None,
        description="Optional fragrance house name (defaults to 'unknown' for custom formulas).",
    )
    is_oriental_house: bool = Field(default=True)
    year: int | None = Field(default=None, ge=1700, le=2035)
    accords: dict[str, float] = Field(
        default_factory=dict,
        description="Accord name -> strength (0..100), e.g. {'oud': 100, 'amber': 80}.",
    )
    top_notes: dict[str, float] = Field(
        default_factory=dict,
        description="Top note name -> weight (0..100).",
    )
    middle_notes: dict[str, float] = Field(
        default_factory=dict,
        description="Heart/middle note name -> weight (0..100).",
    )
    base_notes: dict[str, float] = Field(
        default_factory=dict,
        description="Base note name -> weight (0..100).",
    )
    flat_notes: dict[str, float] = Field(
        default_factory=dict,
        description="Flat notes when no tiered pyramid is defined.",
    )
    top_shap_drivers: int = Field(default=8, ge=3, le=20)

    @model_validator(mode="after")
    def validate_either_id_or_olfactory_input(self) -> PerformancePredictRequest:
        has_custom = bool(
            self.accords or self.top_notes or self.middle_notes or self.base_notes or self.flat_notes
        )
        if not self.perfume_id and not has_custom:
            raise ValueError(
                "Provide either 'perfume_id' or at least one accord/note in the fragrance composition."
            )
        return self


class ShapDriver(BaseModel):
    feature: str
    label: str
    shap_impact: float
    direction: Literal["positive", "negative"]


class PerformanceScorePrediction(BaseModel):
    score: float
    scale_min: float
    scale_max: float
    label: str
    base_value: float
    shap_drivers: list[ShapDriver]


class SeasonalityPrediction(BaseModel):
    winter_pct: float = Field(..., ge=0.0, le=100.0)
    spring_pct: float = Field(..., ge=0.0, le=100.0)
    summer_pct: float = Field(..., ge=0.0, le=100.0)
    autumn_pct: float = Field(..., ge=0.0, le=100.0)
    dominant_season: Literal["winter", "spring", "summer", "autumn"]
    day_pct: float = Field(..., ge=0.0, le=100.0)
    night_pct: float = Field(..., ge=0.0, le=100.0)
    dominant_daypart: Literal["day", "night"]


class PerformancePredictResponse(BaseModel):
    perfume_id: str | None = None
    perfume_name: str | None = None
    brand: str | None = None
    olfactory_family: OlfactoryFamily
    longevity: PerformanceScorePrediction
    sillage: PerformanceScorePrediction
    seasonality: SeasonalityPrediction
    inference_ms: float
    cached: bool = False
