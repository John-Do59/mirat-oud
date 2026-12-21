/**
 * Lightweight deterministic mock backend for Playwright E2E tests in CI
 * (when the 138 MB DuckDB warehouse & ML artifacts are not checked into Git).
 *
 * Serves the exact /api/v1/* contract expected by Next.js SSR and client pages:
 *   - GET /health
 *   - GET /api/v1/perfumes/featured
 *   - GET /api/v1/perfumes/families
 *   - GET /api/v1/perfumes/search
 *   - GET /api/v1/perfumes/:id
 *   - GET /api/v1/perfumes/:id/dupes
 *   - GET /api/v1/predict/performance/:id
 *   - GET /api/v1/houses/oriental
 *   - GET /api/v1/notes
 */
import http from "node:http";

const PORT = Number(process.env.MOCK_API_PORT || 8001);

const SAMPLE_PERFUME = {
  perfume_id: "53641",
  slug: "initio-parfums-prives-oud-for-greatness",
  name: "Oud for Greatness",
  brand: "Initio Parfums Prives",
  brand_normalized: "initio parfums prives",
  year: 2018,
  gender: "unisex",
  olfactory_family: "amber_oriental",
  olfactory_subfamily: "oud_resinous",
  concentration_type: "edp",
  is_oriental_house: false,
  rating_score: 4.35,
  rating_votes: 5420,
  longevity_score: 4.18,
  sillage_score: 3.12,
  winter_pct: 42,
  spring_pct: 15,
  summer_pct: 7,
  autumn_pct: 36,
  day_pct: 32,
  night_pct: 68,
  price_eur: 330,
  price_per_100ml_eur: 366.7,
  price_confidence: "high",
  bottle_asset: "/bottles/amber_oriental.webp",
  orb_color_hex: "#D8B168",
  description:
    "Un bois d'oud royal enveloppé de safran doré, de lavande aromatique et de muscade chaude.",
  accords: [
    { name: "oud", weight: 100 },
    { name: "fresh spicy", weight: 78 },
    { name: "warm spicy", weight: 72 },
    { name: "lavender", weight: 58 },
    { name: "woody", weight: 55 },
  ],
  notes_top: [
    {
      name: "Saffron",
      label_fr: "Safran",
      canonical_id: "saffron",
      tier: "top",
      orb_color_hex: "#D97706",
      asset_path: "/ingredients/saffron.webp",
      volatility_score: 0.55,
    },
    {
      name: "Lavender",
      label_fr: "Lavande",
      canonical_id: "lavender",
      tier: "top",
      orb_color_hex: "#8B5CF6",
      asset_path: "/ingredients/lavender.webp",
      volatility_score: 0.72,
    },
  ],
  notes_middle: [
    {
      name: "Agarwood (Oud)",
      label_fr: "Bois d'Oud",
      canonical_id: "oud",
      tier: "middle",
      orb_color_hex: "#78350F",
      asset_path: "/ingredients/oud.webp",
      volatility_score: 0.1,
    },
  ],
  notes_base: [
    {
      name: "Patchouli",
      label_fr: "Patchouli",
      canonical_id: "patchouli",
      tier: "base",
      orb_color_hex: "#4A2B18",
      asset_path: "/ingredients/patchouli.webp",
      volatility_score: 0.18,
    },
    {
      name: "Musk",
      label_fr: "Musc",
      canonical_id: "musk",
      tier: "base",
      orb_color_hex: "#E5D9C3",
      asset_path: "/ingredients/musk.webp",
      volatility_score: 0.15,
    },
  ],
  notes_flat: [],
  house_metadata: {
    brand: "Initio Parfums Prives",
    country: "France",
    founded_year: 2015,
    category: "niche",
    description: "Maison française de haute parfumerie spécialisée dans les élixirs magnétiques.",
  },
  note_molecules: [
    {
      canonical_id: "oud",
      label_fr: "Bois d'Oud",
      molecule_name: "Agarospirol",
      pubchem_cid: 91746459,
      molecular_formula: "C15H26O",
      molecular_weight: 222.37,
      xlogp: 4.1,
      tpsa: 20.2,
    },
    {
      canonical_id: "saffron",
      label_fr: "Safran",
      molecule_name: "Safranal",
      pubchem_cid: 61041,
      molecular_formula: "C10H14O",
      molecular_weight: 150.22,
      xlogp: 2.5,
      tpsa: 17.1,
    },
  ],
};

const SAMPLE_DUPE_SUMMARY = {
  perfume_id: "64948",
  slug: "lattafa-perfumes-badee-al-oud-oud-for-glory",
  name: "Bade'e Al Oud Oud for Glory",
  brand: "Lattafa Perfumes",
  year: 2020,
  gender: "unisex",
  olfactory_family: "amber_oriental",
  concentration_type: "edp",
  is_oriental_house: true,
  rating_score: 4.21,
  rating_votes: 4890,
  longevity_score: 4.05,
  sillage_score: 2.95,
  price_eur: 29,
  price_per_100ml_eur: 29,
  price_confidence: "high",
  bottle_asset: "/bottles/amber_oriental.webp",
  orb_color_hex: "#D8B168",
};

const SAMPLE_DUPES_RESPONSE = {
  reference: SAMPLE_PERFUME,
  dupes: [
    {
      perfume: SAMPLE_DUPE_SUMMARY,
      similarity_score: 0.96,
      similarity_pct: 96,
      rank: 1,
      shared_notes: ["Bois d'Oud", "Safran", "Lavande", "Patchouli"],
      shared_accords: ["oud", "warm spicy", "fresh spicy"],
      curated_grade: "exact_clone",
      community_up_votes: 1725,
      estimated_savings_eur: 301,
      price_ratio: 11.4,
      longevity_delta: -0.13,
    },
  ],
  total_candidates_scanned: 7743,
  model_version: "two_stage_ltr_v4.1",
};

const SAMPLE_PREDICTION = {
  perfume_id: "53641",
  longevity: { score: 4.08, label_fr: "Très longue tenue (8-12 h)", scale_max: 5 },
  sillage: { score: 2.98, label_fr: "Fort", scale_max: 4 },
  seasonality: {
    winter_pct: 42,
    spring_pct: 15,
    summer_pct: 7,
    autumn_pct: 36,
    day_pct: 32,
    night_pct: 68,
    best_season: "winter",
    best_time: "night",
  },
  longevity_shap_drivers: [
    { feature: "canon:oud", label_fr: "Bois d'Oud", impact: 0.24, direction: "positive" },
    { feature: "accord:oud", label_fr: "Accord Oud", impact: 0.14, direction: "positive" },
    { feature: "mean_molecular_weight", label_fr: "Masse molaire élevée", impact: 0.09, direction: "positive" },
  ],
  sillage_shap_drivers: [
    { feature: "canon:oud", label_fr: "Bois d'Oud", impact: 0.19, direction: "positive" },
  ],
  model_version: "catboost_v3.1",
};

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const p = url.pathname;

  if (p === "/health") {
    return sendJson(res, 200, { status: "ok", duckdb_ready: true, redis_connected: false });
  }
  if (p === "/api/v1/perfumes/featured") {
    return sendJson(res, 200, { items: [SAMPLE_DUPE_SUMMARY, SAMPLE_PERFUME] });
  }
  if (p === "/api/v1/perfumes/families") {
    return sendJson(res, 200, {
      families: [
        { olfactory_family: "amber_oriental", perfume_count: 15325, avg_longevity: 3.7, avg_sillage: 2.6 },
        { olfactory_family: "woody_spicy", perfume_count: 36021, avg_longevity: 3.4, avg_sillage: 2.4 },
        { olfactory_family: "floral_powdery", perfume_count: 31808, avg_longevity: 3.1, avg_sillage: 2.2 },
        { olfactory_family: "fresh_citrus", perfume_count: 41343, avg_longevity: 2.7, avg_sillage: 2.0 },
        { olfactory_family: "gourmand", perfume_count: 15740, avg_longevity: 3.6, avg_sillage: 2.5 },
      ],
    });
  }
  if (p === "/api/v1/perfumes/search") {
    return sendJson(res, 200, {
      items: [SAMPLE_PERFUME, SAMPLE_DUPE_SUMMARY],
      total: 2,
      page: 1,
      page_size: 24,
      total_pages: 1,
    });
  }
  if (p.match(/^\/api\/v1\/perfumes\/[^/]+\/dupes$/)) {
    return sendJson(res, 200, SAMPLE_DUPES_RESPONSE);
  }
  if (p.match(/^\/api\/v1\/perfumes\/[^/]+$/)) {
    return sendJson(res, 200, SAMPLE_PERFUME);
  }
  if (p.match(/^\/api\/v1\/predict\/performance\/[^/]+$/)) {
    return sendJson(res, 200, SAMPLE_PREDICTION);
  }
  if (p === "/api/v1/houses/oriental") {
    return sendJson(res, 200, { houses: [{ brand: "Lattafa Perfumes", perfume_count: 540 }] });
  }
  if (p === "/api/v1/notes") {
    return sendJson(res, 200, { notes: SAMPLE_PERFUME.notes_top });
  }
  return sendJson(res, 404, { detail: `Mock endpoint not found: ${p}` });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[mock-api-server] listening on http://127.0.0.1:${PORT}`);
});
