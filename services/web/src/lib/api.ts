import type {
  ConcentrationType,
  DupeSearchResponse,
  FamilyDistributionItem,
  HouseMetadata,
  LayeringSimulateResponse,
  LayeringSuggestionsResponse,
  NoteCatalogItem,
  OlfactoryFamily,
  OrientalHouseSummary,
  PaginatedPerfumesResponse,
  PerformancePredictResponse,
  PerfumeDetail,
  PerfumeSummary,
  TrendingPerfumesResponse,
} from "./types";

function getCatalogBaseUrl(): string {
  if (typeof window === "undefined") {
    return process.env.INTERNAL_CATALOG_API_URL || "http://127.0.0.1:8001";
  }
  return "";
}

function getMlBaseUrl(): string {
  if (typeof window === "undefined") {
    return process.env.INTERNAL_ML_SERVICE_URL || "http://127.0.0.1:8002";
  }
  return "";
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return (await res.json()) as T;
}

export interface SearchPerfumesParams {
  q?: string;
  olfactory_family?: OlfactoryFamily;
  is_oriental_house?: boolean;
  gender?: "male" | "female" | "unisex";
  concentration_type?: ConcentrationType;
  brand?: string;
  sort_by?: "popularity" | "rating" | "longevity" | "sillage" | "year";
  limit?: number;
  offset?: number;
}

export async function searchPerfumes(
  params: SearchPerfumesParams
): Promise<PaginatedPerfumesResponse> {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.olfactory_family) qs.set("olfactory_family", params.olfactory_family);
  if (params.is_oriental_house !== undefined) {
    qs.set("is_oriental_house", String(params.is_oriental_house));
  }
  if (params.gender) qs.set("gender", params.gender);
  if (params.concentration_type) qs.set("concentration_type", params.concentration_type);
  if (params.brand) qs.set("brand", params.brand);
  if (params.sort_by) qs.set("sort_by", params.sort_by);
  qs.set("limit", String(params.limit ?? 18));
  qs.set("offset", String(params.offset ?? 0));

  return fetchJson<PaginatedPerfumesResponse>(
    `${getCatalogBaseUrl()}/api/v1/perfumes/search?${qs.toString()}`,
    { cache: "no-store" }
  );
}

export async function getFeaturedPerfumes(
  options: { oriental_only?: boolean; olfactory_family?: OlfactoryFamily; limit?: number } = {}
): Promise<PerfumeSummary[]> {
  const qs = new URLSearchParams();
  if (options.oriental_only) qs.set("oriental_only", "true");
  if (options.olfactory_family) qs.set("olfactory_family", options.olfactory_family);
  qs.set("limit", String(options.limit ?? 8));
  return fetchJson<PerfumeSummary[]>(
    `${getCatalogBaseUrl()}/api/v1/perfumes/featured?${qs.toString()}`,
    { next: { revalidate: 300 } } as RequestInit
  );
}

export async function getTrendingPerfumes(
  options: { limit?: number; oriental_only?: boolean } = {}
): Promise<TrendingPerfumesResponse | null> {
  try {
    const qs = new URLSearchParams();
    qs.set("limit", String(options.limit ?? 4));
    if (options.oriental_only) qs.set("oriental_only", "true");
    const data = await fetchJson<TrendingPerfumesResponse>(
      `${getCatalogBaseUrl()}/api/v1/perfumes/trending?${qs.toString()}`,
      { cache: "no-store" }
    );
    if (!data || !Array.isArray(data.items)) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function getFamilyDistribution(): Promise<FamilyDistributionItem[]> {
  return fetchJson<FamilyDistributionItem[]>(
    `${getCatalogBaseUrl()}/api/v1/perfumes/families`,
    { next: { revalidate: 600 } } as RequestInit
  );
}

export async function getOrientalHouses(limit = 16): Promise<OrientalHouseSummary[]> {
  return fetchJson<OrientalHouseSummary[]>(
    `${getCatalogBaseUrl()}/api/v1/houses/oriental?limit=${limit}`,
    { next: { revalidate: 600 } } as RequestInit
  );
}

export async function getHousesMetadata(
  options: { q?: string; country?: string; limit?: number } = {}
): Promise<HouseMetadata[]> {
  try {
    const qs = new URLSearchParams();
    if (options.q) qs.set("q", options.q);
    if (options.country) qs.set("country", options.country);
    qs.set("limit", String(options.limit ?? 20));
    return await fetchJson<HouseMetadata[]>(
      `${getCatalogBaseUrl()}/api/v1/houses/metadata?${qs.toString()}`,
      { next: { revalidate: 600 } } as RequestInit
    );
  } catch {
    return [];
  }
}

export async function getNotesCatalog(
  options: { q?: string; primary_tier?: "top" | "middle" | "base"; limit?: number } = {}
): Promise<NoteCatalogItem[]> {
  const qs = new URLSearchParams();
  if (options.q) qs.set("q", options.q);
  if (options.primary_tier) qs.set("primary_tier", options.primary_tier);
  qs.set("limit", String(options.limit ?? 40));
  return fetchJson<NoteCatalogItem[]>(
    `${getCatalogBaseUrl()}/api/v1/notes?${qs.toString()}`,
    { next: { revalidate: 600 } } as RequestInit
  );
}

export async function getPerfumeDetail(perfumeId: string): Promise<PerfumeDetail | null> {
  try {
    return await fetchJson<PerfumeDetail>(
      `${getCatalogBaseUrl()}/api/v1/perfumes/${encodeURIComponent(perfumeId)}`,
      { cache: "no-store" }
    );
  } catch {
    return null;
  }
}

export async function getOrientalDupes(
  perfumeId: string,
  options: {
    limit?: number;
    min_similarity?: number;
    olfactory_family?: OlfactoryFamily;
    concentration_type?: ConcentrationType;
  } = {}
): Promise<DupeSearchResponse> {
  const qs = new URLSearchParams();
  qs.set("limit", String(options.limit ?? 12));
  if (options.min_similarity !== undefined) qs.set("min_similarity", String(options.min_similarity));
  if (options.olfactory_family) qs.set("olfactory_family", options.olfactory_family);
  if (options.concentration_type) qs.set("concentration_type", options.concentration_type);

  return fetchJson<DupeSearchResponse>(
    `${getMlBaseUrl()}/api/v1/dupes/${encodeURIComponent(perfumeId)}?${qs.toString()}`,
    { cache: "no-store" }
  );
}

export async function predictPerfumePerformance(
  perfumeId: string,
  topShapDrivers = 8
): Promise<PerformancePredictResponse | null> {
  try {
    return await fetchJson<PerformancePredictResponse>(
      `${getMlBaseUrl()}/api/v1/predict/performance/${encodeURIComponent(perfumeId)}?top_shap_drivers=${topShapDrivers}`,
      { cache: "no-store" }
    );
  } catch {
    return null;
  }
}

export interface CustomFormulaPredictPayload {
  olfactory_family: OlfactoryFamily;
  gender: "male" | "female" | "unisex";
  concentration_type: ConcentrationType;
  brand?: string | null;
  is_oriental_house: boolean;
  year?: number | null;
  accords: Record<string, number>;
  top_notes: Record<string, number>;
  middle_notes: Record<string, number>;
  base_notes: Record<string, number>;
  top_shap_drivers?: number;
}

export async function predictCustomFormula(
  payload: CustomFormulaPredictPayload,
  accessToken?: string | null
): Promise<PerformancePredictResponse> {
  return fetchJson<PerformancePredictResponse>(
    `${getMlBaseUrl()}/api/v1/predict/performance`,
    {
      method: "POST",
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      body: JSON.stringify(payload),
    }
  );
}

export interface LayeringSimulatePayload {
  base_perfume_id: string;
  top_perfume_id: string;
  base_ratio?: number;
  top_shap_drivers?: number;
}

export async function simulateLayering(
  payload: LayeringSimulatePayload,
  accessToken?: string | null
): Promise<LayeringSimulateResponse> {
  return fetchJson<LayeringSimulateResponse>(
    `${getMlBaseUrl()}/api/v1/layering/simulate`,
    {
      method: "POST",
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      body: JSON.stringify(payload),
    }
  );
}

export async function suggestLayeringPartners(
  perfumeId: string,
  options: { limit?: number; prefer_attar_or_extrait?: boolean } = {}
): Promise<LayeringSuggestionsResponse> {
  const qs = new URLSearchParams();
  qs.set("limit", String(options.limit ?? 5));
  if (options.prefer_attar_or_extrait) {
    qs.set("prefer_attar_or_extrait", "true");
  }
  return fetchJson<LayeringSuggestionsResponse>(
    `${getMlBaseUrl()}/api/v1/layering/suggest/${encodeURIComponent(perfumeId)}?${qs.toString()}`,
    { cache: "no-store" }
  );
}
