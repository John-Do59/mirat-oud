export type OlfactoryFamily =
  | "amber_oriental"
  | "woody_spicy"
  | "floral_powdery"
  | "fresh_citrus"
  | "gourmand";

export type ConcentrationType =
  | "extrait"
  | "oil_attar"
  | "elixir"
  | "edp_intense"
  | "parfum"
  | "edp"
  | "edt"
  | "edc"
  | "mist"
  | "unknown";

export interface AccordItem {
  name: string;
  strength: number;
}

export type PriceConfidence = "high" | "medium" | "none";
export type CuratedMatchGrade = "exact_clone" | "close_twist" | "inspired_by";
export type AutoFidelityTier = "very_close" | "close_interpretation" | "creative_twist";

export interface PyramidTierDiff {
  match_pct: number | null;
  shared: string[];
  extra: string[];
  missing: string[];
}

export interface PyramidComparison {
  has_tiered_comparison: boolean;
  top: PyramidTierDiff;
  heart: PyramidTierDiff;
  base: PyramidTierDiff;
}

export interface PriceEstimate {
  estimated_price_eur: number | null;
  price_per_100ml_eur: number | null;
  price_min_eur: number | null;
  price_max_eur: number | null;
  sample_count: number;
  confidence: PriceConfidence;
}

export interface PriceComparison {
  reference_price_100ml_eur: number | null;
  dupe_price_100ml_eur: number | null;
  price_ratio: number | null;
  estimated_savings_eur: number | null;
  savings_pct: number | null;
  confidence: PriceConfidence;
}

export interface NoteItem {
  name: string;
  slug: string;
  weight: number;
  asset_path: string;
  canonical_id?: string | null;
  label_fr?: string | null;
  facet_fr?: string | null;
  olfactory_family?: OlfactoryFamily | null;
  orb_color_hex?: string | null;
  material_origin?: string | null;
  scent_description?: string | null;
}

export interface NoteMoleculeItem {
  canonical_id: string;
  label_fr: string;
  olfactory_family?: OlfactoryFamily | null;
  default_tier: string;
  volatility_score: number;
  pubchem_cid: number;
  molecule_name: string;
  molecular_formula?: string | null;
  molecular_weight?: number | null;
  xlogp?: number | null;
  tpsa?: number | null;
  source?: string;
}

export interface HouseMetadata {
  brand_normalized: string;
  house_id: string;
  house_name: string;
  country?: string | null;
  founded_year?: number | null;
  house_type?: string | null;
  portrait?: string | null;
  scento_perfume_count: number;
  attribution?: string;
}

export interface OlfactoryPyramid {
  has_tiered_notes: boolean;
  notes_voted: boolean;
  top: NoteItem[];
  middle: NoteItem[];
  base: NoteItem[];
  flat: NoteItem[];
}

export interface CommunityMetrics {
  rating_score: number | null;
  rating_votes: number;
  longevity_score: number | null;
  longevity_votes: number;
  sillage_score: number | null;
  sillage_votes: number;
  price_value_score: number | null;
  price_value_votes: number;
  popularity_magnitude: number;
}

export interface SeasonProfile {
  winter_pct: number | null;
  spring_pct: number | null;
  summer_pct: number | null;
  autumn_pct: number | null;
  dominant_season: string | null;
  day_pct: number | null;
  night_pct: number | null;
  dominant_daypart: string | null;
  season_votes: number;
}

export interface PerfumeSummary {
  perfume_id: string;
  slug: string;
  name: string;
  brand: string;
  year: number | null;
  gender: string;
  concentration_type: ConcentrationType;
  is_oriental_house: boolean;
  olfactory_family: OlfactoryFamily;
  top_accords: string[];
  rating_score: number | null;
  rating_votes: number;
  longevity_score: number | null;
  sillage_score: number | null;
  dominant_season: string | null;
  popularity_magnitude: number;
  pricing?: PriceEstimate | null;
}

export interface PerfumeDetail {
  perfume_id: string;
  slug: string;
  name: string;
  brand: string;
  collection: string | null;
  year: number | null;
  gender: string;
  concentration_type: ConcentrationType;
  perfumers: string;
  description: string;
  source: string;
  is_oriental_house: boolean;
  olfactory_family: OlfactoryFamily;
  accords: AccordItem[];
  pyramid: OlfactoryPyramid;
  community: CommunityMetrics;
  seasonality: SeasonProfile;
  pricing?: PriceEstimate | null;
  house_metadata?: HouseMetadata | null;
  note_molecules?: NoteMoleculeItem[];
}

export interface PaginatedPerfumesResponse {
  query: string | null;
  total: number;
  limit: number;
  offset: number;
  items: PerfumeSummary[];
}

export interface DupeItem {
  perfume_id: string;
  slug: string;
  name: string;
  brand: string;
  year: number | null;
  gender: string;
  concentration_type: ConcentrationType;
  olfactory_family: OlfactoryFamily;
  similarity_score: number;
  shared_notes: string[];
  extra_notes?: string[];
  missing_notes?: string[];
  shared_accords: string[];
  auto_fidelity_tier?: AutoFidelityTier | null;
  pyramid_comparison?: PyramidComparison | null;
  rating_score: number | null;
  longevity_score: number | null;
  sillage_score: number | null;
  community_validated: boolean;
  community_up_votes: number;
  community_approval_ratio: number | null;
  curated_grade?: CuratedMatchGrade | null;
  price_per_100ml_eur?: number | null;
  price_confidence?: PriceConfidence;
  pricing_comparison?: PriceComparison | null;
}

export interface DupeSearchResponse {
  reference_perfume_id: string;
  dupes: DupeItem[];
  total_candidates_scanned: number;
  inference_ms: number;
  cached: boolean;
}

export interface ShapDriver {
  feature: string;
  label: string;
  shap_impact: number;
  direction: "positive" | "negative";
}

export interface PerformanceScorePrediction {
  score: number;
  scale_min: number;
  scale_max: number;
  label: string;
  base_value: number;
  shap_drivers: ShapDriver[];
}

export interface SeasonalityPrediction {
  winter_pct: number;
  spring_pct: number;
  summer_pct: number;
  autumn_pct: number;
  dominant_season: "winter" | "spring" | "summer" | "autumn";
  day_pct: number;
  night_pct: number;
  dominant_daypart: "day" | "night";
}

export interface PerformancePredictResponse {
  perfume_id: string | null;
  perfume_name: string | null;
  brand: string | null;
  olfactory_family: OlfactoryFamily;
  longevity: PerformanceScorePrediction;
  sillage: PerformanceScorePrediction;
  seasonality: SeasonalityPrediction;
  inference_ms: number;
  cached: boolean;
}

export interface FamilyDistributionItem {
  olfactory_family: OlfactoryFamily;
  perfume_count: number;
  oriental_count: number;
  avg_longevity: number | null;
  avg_sillage: number | null;
}

export interface OrientalHouseSummary {
  brand: string;
  brand_normalized: string;
  perfume_count: number;
  avg_rating: number | null;
  avg_longevity: number | null;
  avg_sillage: number | null;
  total_popularity: number;
}

export interface NoteCatalogItem {
  note_name: string;
  note_slug: string;
  perfume_count: number;
  top_count: number;
  middle_count: number;
  base_count: number;
  primary_tier: string;
  asset_path: string;
  canonical_id?: string | null;
  label_fr?: string | null;
  facet_fr?: string | null;
  olfactory_family?: OlfactoryFamily | null;
  orb_color_hex?: string | null;
  material_origin?: string | null;
  material_family?: string | null;
  scent_description?: string | null;
}

// Supabase user tables (aligned with supabase/migrations/001_init_schema.sql)
export interface UserProfile {
  id: string;
  username: string | null;
  display_name: string | null;
  favorite_family: OlfactoryFamily | null;
  preferred_notes: string[];
  avatar_url: string | null;
  created_at: string;
}

export interface SavedPerfumeRow {
  id: number;
  user_id: string;
  perfume_id: string;
  perfume_name: string;
  brand_name: string;
  olfactory_family: OlfactoryFamily | null;
  collection_status: "favorite" | "owned" | "wishlist" | "tested";
  personal_rating: number | null;
  personal_notes: string | null;
  created_at: string;
}

export interface TrendingPerfumeItem extends PerfumeSummary {
  weekly_views: number;
  rank: number;
}

export interface TrendingPerfumesResponse {
  period: string;
  source: "live_redis" | "live_memory" | "featured_fallback";
  items: TrendingPerfumeItem[];
}

export type FeedbackType = "dupe" | "layering";

export type FeedbackReasonTag =
  | "exact_match"
  | "better_longevity"
  | "sweeter_twist"
  | "different_opening"
  | "too_different"
  | "great_synergy"
  | "too_heavy";

export interface UserFeedbackVote {
  vote: 1 | -1;
  reason_tag: FeedbackReasonTag | null;
}

export interface FeedbackAggregateCount {
  up_votes: number;
  down_votes: number;
}

export interface SavedDupeRow {
  id: number;
  user_id: string;
  reference_perfume_id: string;
  reference_perfume_name: string;
  reference_brand: string;
  dupe_perfume_id: string;
  dupe_perfume_name: string;
  dupe_brand: string;
  similarity_score: number | null;
  shared_notes: string[];
  estimated_savings_eur?: number | null;
  price_ratio?: number | null;
  personal_notes: string | null;
  created_at: string;
}

export interface SavedPredictionRow {
  id: number;
  user_id: string;
  formula_hash: string;
  formula_label: string;
  olfactory_family: OlfactoryFamily;
  concentration_type: ConcentrationType;
  gender: "male" | "female" | "unisex";
  top_notes: string[];
  middle_notes: string[];
  base_notes: string[];
  accords: Record<string, number>;
  longevity_score: number;
  longevity_label: string;
  sillage_score: number;
  sillage_label: string;
  dominant_season: string;
  dominant_daypart: string;
  created_at: string;
}

// Model 3: Unsupervised NPMI Oriental Layering Simulator
export type LayeringVerdict =
  | "Accord Royal"
  | "Synergie Équilibrée"
  | "Mariage Audacieux"
  | "Doublon Redondant"
  | "Association Risquée";

export interface LayeringPerfumeBrief {
  perfume_id: string;
  name: string;
  brand: string;
  olfactory_family: OlfactoryFamily;
  concentration_type: ConcentrationType;
  is_oriental_house: boolean;
  mean_volatility: number;
  longevity_score: number | null;
  sillage_score: number | null;
}

export interface LayeringNoteBridge {
  canonical_id: string;
  label_fr: string;
  facet_fr: string;
  olfactory_family: OlfactoryFamily;
  orb_color_hex: string;
  asset_path: string | null;
  volatility_score: number;
}

export interface LayeringPairInsight {
  base_note_id: string;
  base_note_fr: string;
  top_note_id: string;
  top_note_fr: string;
  npmi: number;
}

export interface LayeringScoreBreakdown {
  synergy_npmi: number;
  bridge_notes: number;
  volatility_architecture: number;
  anti_redundancy: number;
}

export interface LayeringRitual {
  should_swap_order: boolean;
  swap_reason_fr: string | null;
  base_dosage_fr: string;
  top_dosage_fr: string;
  steps_fr: string[];
}

export interface LayeringSimulateResponse {
  base_perfume: LayeringPerfumeBrief;
  top_perfume: LayeringPerfumeBrief;
  base_ratio: number;
  harmony_score: number;
  verdict: LayeringVerdict;
  verdict_summary_fr: string;
  breakdown: LayeringScoreBreakdown;
  bridge_notes: LayeringNoteBridge[];
  synergy_pairs: LayeringPairInsight[];
  conflict_pairs: LayeringPairInsight[];
  warnings_fr: string[];
  ritual: LayeringRitual;
  combined_prediction: PerformancePredictResponse;
  longevity_delta_vs_base: number | null;
  longevity_delta_vs_top: number | null;
  sillage_delta_vs_base: number | null;
  sillage_delta_vs_top: number | null;
  model_version: string;
  corpus_size: number;
  inference_ms: number;
}

export interface LayeringPartnerItem {
  perfume_id: string;
  slug: string;
  name: string;
  brand: string;
  year: number | null;
  gender: string;
  concentration_type: ConcentrationType;
  olfactory_family: OlfactoryFamily;
  harmony_score: number;
  verdict: LayeringVerdict;
  recommended_role: "base" | "top";
  bridge_notes_fr: string[];
  top_synergy_fr: string | null;
  rating_score: number | null;
  longevity_score: number | null;
  sillage_score: number | null;
  price_per_100ml_eur: number | null;
  price_confidence: PriceConfidence;
}

export interface LayeringSuggestionsResponse {
  reference_perfume_id: string;
  reference_name: string;
  reference_brand: string;
  partners: LayeringPartnerItem[];
  total_candidates_scanned: number;
  inference_ms: number;
}
