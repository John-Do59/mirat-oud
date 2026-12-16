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
  shared_accords: string[];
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
