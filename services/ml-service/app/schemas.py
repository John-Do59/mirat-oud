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
    layering_ready: bool = False
    duckdb_ready: bool
    redis_connected: bool
    oriental_candidates_count: int
    timestamp: datetime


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


# ============================================================================
# Model 3: Unsupervised NPMI Oriental Layering Simulator + CatBoost/SHAP
# ============================================================================

LayeringVerdict = Literal[
    "Accord Royal",
    "Synergie Équilibrée",
    "Mariage Audacieux",
    "Doublon Redondant",
    "Association Risquée",
]


class LayeringSimulateRequest(BaseModel):
    base_perfume_id: str = Field(..., min_length=1, description="First-layer (Base) perfume_id.")
    top_perfume_id: str = Field(..., min_length=1, description="Second-layer (Top) perfume_id.")
    base_ratio: float = Field(
        default=0.6,
        ge=0.25,
        le=0.80,
        description="Proportion of Base layer in merged olfactory formula (0.25..0.80).",
    )
    top_shap_drivers: int = Field(default=8, ge=3, le=16)


class LayeringPerfumeBrief(BaseModel):
    perfume_id: str
    name: str
    brand: str
    olfactory_family: OlfactoryFamily
    concentration_type: ConcentrationType = "unknown"
    is_oriental_house: bool = False
    mean_volatility: float
    longevity_score: float | None = None
    sillage_score: float | None = None


class LayeringNoteBridge(BaseModel):
    canonical_id: str
    label_fr: str
    facet_fr: str
    olfactory_family: OlfactoryFamily
    orb_color_hex: str
    asset_path: str | None = None
    volatility_score: float


class LayeringPairInsight(BaseModel):
    base_note_id: str
    base_note_fr: str
    top_note_id: str
    top_note_fr: str
    npmi: float


class LayeringScoreBreakdown(BaseModel):
    synergy_npmi: float = Field(..., ge=0.0, le=100.0)
    bridge_notes: float = Field(..., ge=0.0, le=100.0)
    volatility_architecture: float = Field(..., ge=0.0, le=100.0)
    anti_redundancy: float = Field(..., ge=0.0, le=100.0)


class LayeringRitual(BaseModel):
    should_swap_order: bool = False
    swap_reason_fr: str | None = None
    base_dosage_fr: str
    top_dosage_fr: str
    steps_fr: list[str]


class LayeringSimulateResponse(BaseModel):
    base_perfume: LayeringPerfumeBrief
    top_perfume: LayeringPerfumeBrief
    base_ratio: float
    harmony_score: float = Field(..., ge=0.0, le=100.0)
    verdict: LayeringVerdict
    verdict_summary_fr: str
    breakdown: LayeringScoreBreakdown
    bridge_notes: list[LayeringNoteBridge] = Field(default_factory=list)
    synergy_pairs: list[LayeringPairInsight] = Field(default_factory=list)
    conflict_pairs: list[LayeringPairInsight] = Field(default_factory=list)
    warnings_fr: list[str] = Field(default_factory=list)
    ritual: LayeringRitual
    combined_prediction: PerformancePredictResponse
    longevity_delta_vs_base: float | None = None
    longevity_delta_vs_top: float | None = None
    sillage_delta_vs_base: float | None = None
    sillage_delta_vs_top: float | None = None
    model_version: str
    corpus_size: int
    inference_ms: float


class LayeringPartnerItem(BaseModel):
    perfume_id: str
    slug: str
    name: str
    brand: str
    year: int | None = None
    gender: str
    concentration_type: ConcentrationType = "unknown"
    olfactory_family: OlfactoryFamily
    harmony_score: float = Field(..., ge=0.0, le=100.0)
    verdict: LayeringVerdict
    recommended_role: Literal["base", "top"]
    bridge_notes_fr: list[str] = Field(default_factory=list)
    top_synergy_fr: str | None = None
    rating_score: float | None = None
    longevity_score: float | None = None
    sillage_score: float | None = None
    price_per_100ml_eur: float | None = None
    price_confidence: PriceConfidence = "none"


class LayeringSuggestionsResponse(BaseModel):
    reference_perfume_id: str
    reference_name: str
    reference_brand: str
    partners: list[LayeringPartnerItem]
    total_candidates_scanned: int
    inference_ms: float
