/**
 * Lightweight deterministic mock backend for Playwright E2E tests in CI
 * (when the 138 MB DuckDB warehouse & ML artifacts are not checked into Git).
 *
 * Matches the exact TypeScript contracts in services/web/src/lib/types.ts.
 */
import http from "node:http";

const PORT = Number(process.env.MOCK_API_PORT || 8001);

const SAMPLE_PERFUME_SUMMARY = {
  perfume_id: "53641",
  slug: "initio-parfums-prives-oud-for-greatness",
  name: "Oud for Greatness",
  brand: "Initio Parfums Prives",
  year: 2018,
  gender: "unisex",
  concentration_type: "edp",
  is_oriental_house: false,
  olfactory_family: "amber_oriental",
  top_accords: ["oud", "fresh spicy", "warm spicy", "lavender", "woody"],
  rating_score: 4.35,
  rating_votes: 5420,
  longevity_score: 4.18,
  sillage_score: 3.12,
  dominant_season: "winter",
  popularity_magnitude: 95,
  pricing: {
    estimated_price_eur: 330,
    price_per_100ml_eur: 366.7,
    price_min_eur: 310,
    price_max_eur: 350,
    sample_count: 4,
    confidence: "high",
  },
};

const SAMPLE_DUPE_SUMMARY = {
  perfume_id: "64948",
  slug: "lattafa-perfumes-badee-al-oud-oud-for-glory",
  name: "Bade'e Al Oud Oud for Glory",
  brand: "Lattafa Perfumes",
  year: 2020,
  gender: "unisex",
  concentration_type: "edp",
  is_oriental_house: true,
  olfactory_family: "amber_oriental",
  top_accords: ["oud", "warm spicy", "fresh spicy", "patchouli"],
  rating_score: 4.21,
  rating_votes: 4890,
  longevity_score: 4.05,
  sillage_score: 2.95,
  dominant_season: "winter",
  popularity_magnitude: 92,
  pricing: {
    estimated_price_eur: 29,
    price_per_100ml_eur: 29,
    price_min_eur: 25,
    price_max_eur: 35,
    sample_count: 6,
    confidence: "high",
  },
};

const SAMPLE_PERFUME_DETAIL = {
  perfume_id: "53641",
  slug: "initio-parfums-prives-oud-for-greatness",
  name: "Oud for Greatness",
  brand: "Initio Parfums Prives",
  collection: "Black Gold Project",
  year: 2018,
  gender: "unisex",
  concentration_type: "edp",
  perfumers: "Alberto Morillas",
  description:
    "Un bois d'oud royal enveloppé de safran doré, de lavande aromatique et de muscade chaude.",
  source: "ledecanteur",
  is_oriental_house: false,
  olfactory_family: "amber_oriental",
  accords: [
    { name: "oud", strength: 100 },
    { name: "fresh spicy", strength: 78 },
    { name: "warm spicy", strength: 72 },
    { name: "lavender", strength: 58 },
    { name: "woody", strength: 55 },
  ],
  pyramid: {
    has_tiered_notes: true,
    notes_voted: true,
    top: [
      {
        name: "Saffron",
        slug: "saffron",
        weight: 85,
        asset_path: "/ingredients/saffron.webp",
        canonical_id: "saffron",
        label_fr: "Safran",
        facet_fr: "Épicé doré",
        olfactory_family: "woody_spicy",
        orb_color_hex: "#D97706",
      },
      {
        name: "Lavender",
        slug: "lavender",
        weight: 64,
        asset_path: "/ingredients/lavender.webp",
        canonical_id: "lavender",
        label_fr: "Lavande",
        facet_fr: "Aromatique",
        olfactory_family: "fresh_citrus",
        orb_color_hex: "#8B5CF6",
      },
    ],
    middle: [
      {
        name: "Agarwood (Oud)",
        slug: "agarwood-oud",
        weight: 100,
        asset_path: "/ingredients/oud.webp",
        canonical_id: "oud",
        label_fr: "Bois d'Oud",
        facet_fr: "Boisé résineux",
        olfactory_family: "amber_oriental",
        orb_color_hex: "#78350F",
      },
    ],
    base: [
      {
        name: "Patchouli",
        slug: "patchouli",
        weight: 72,
        asset_path: "/ingredients/patchouli.webp",
        canonical_id: "patchouli",
        label_fr: "Patchouli",
        facet_fr: "Boisé terreux",
        olfactory_family: "woody_spicy",
        orb_color_hex: "#4A2B18",
      },
      {
        name: "Musk",
        slug: "musk",
        weight: 60,
        asset_path: "/ingredients/musk.webp",
        canonical_id: "musk",
        label_fr: "Musc",
        facet_fr: "Velouté",
        olfactory_family: "floral_powdery",
        orb_color_hex: "#E5D9C3",
      },
    ],
    flat: [],
  },
  community: {
    rating_score: 4.35,
    rating_votes: 5420,
    longevity_score: 4.18,
    longevity_votes: 2150,
    sillage_score: 3.12,
    sillage_votes: 1980,
    price_value_score: 2.9,
    price_value_votes: 920,
    popularity_magnitude: 95,
  },
  seasonality: {
    winter_pct: 42,
    spring_pct: 15,
    summer_pct: 7,
    autumn_pct: 36,
    dominant_season: "winter",
    day_pct: 32,
    night_pct: 68,
    dominant_daypart: "night",
    season_votes: 1850,
  },
  pricing: SAMPLE_PERFUME_SUMMARY.pricing,
  house_metadata: {
    brand_normalized: "initio parfums prives",
    house_id: "initio-parfums-prives",
    house_name: "Initio Parfums Prives",
    country: "France",
    founded_year: 2015,
    house_type: "niche",
    portrait: "Maison française de haute parfumerie spécialisée dans les élixirs magnétiques.",
    scento_perfume_count: 19,
    attribution: "Scento Open Perfume Database (CC BY 4.0)",
  },
  note_molecules: [
    {
      canonical_id: "oud",
      label_fr: "Bois d'Oud",
      olfactory_family: "amber_oriental",
      default_tier: "base",
      volatility_score: 0.1,
      pubchem_cid: 91746459,
      molecule_name: "Agarospirol",
      molecular_formula: "C15H26O",
      molecular_weight: 222.37,
      xlogp: 4.1,
      tpsa: 20.2,
      source: "PubChem PUG-REST (NIH)",
    },
    {
      canonical_id: "saffron",
      label_fr: "Safran",
      olfactory_family: "woody_spicy",
      default_tier: "top",
      volatility_score: 0.55,
      pubchem_cid: 61041,
      molecule_name: "Safranal",
      molecular_formula: "C10H14O",
      molecular_weight: 150.22,
      xlogp: 2.5,
      tpsa: 17.1,
      source: "PubChem PUG-REST (NIH)",
    },
  ],
};

const SAMPLE_DUPES_RESPONSE = {
  reference_perfume_id: "53641",
  dupes: [
    {
      perfume_id: "64948",
      slug: "lattafa-perfumes-badee-al-oud-oud-for-glory",
      name: "Bade'e Al Oud Oud for Glory",
      brand: "Lattafa Perfumes",
      year: 2020,
      gender: "unisex",
      concentration_type: "edp",
      olfactory_family: "amber_oriental",
      similarity_score: 0.96,
      shared_notes: ["Agarwood (Oud)", "Saffron", "Lavender", "Patchouli"],
      extra_notes: ["Nutmeg"],
      missing_notes: [],
      shared_accords: ["oud", "warm spicy", "fresh spicy"],
      auto_fidelity_tier: "very_close",
      pyramid_comparison: {
        has_tiered_comparison: true,
        top: { match_pct: 100, shared: ["Saffron", "Lavender"], extra: [], missing: [] },
        heart: { match_pct: 50, shared: ["Agarwood (Oud)"], extra: ["Nutmeg"], missing: [] },
        base: { match_pct: 100, shared: ["Patchouli", "Musk"], extra: [], missing: [] },
      },
      rating_score: 4.21,
      longevity_score: 4.05,
      sillage_score: 2.95,
      community_validated: true,
      community_up_votes: 1725,
      community_approval_ratio: 0.94,
      curated_grade: "exact_clone",
      price_per_100ml_eur: 29,
      price_confidence: "high",
      pricing_comparison: {
        reference_price_100ml_eur: 366.7,
        dupe_price_100ml_eur: 29,
        price_ratio: 12.6,
        estimated_savings_eur: 337.7,
        savings_pct: 92.1,
        confidence: "high",
      },
    },
  ],
  total_candidates_scanned: 7743,
  inference_ms: 1.83,
  cached: false,
};

const SAMPLE_PREDICTION = {
  perfume_id: "53641",
  perfume_name: "Oud for Greatness",
  brand: "Initio Parfums Prives",
  olfactory_family: "amber_oriental",
  longevity: {
    score: 4.08,
    scale_min: 1,
    scale_max: 5,
    label: "Très longue tenue (8–12 h)",
    base_value: 3.2,
    shap_drivers: [
      { feature: "canon:oud", label: "Bois d'Oud", shap_impact: 0.24, direction: "positive" },
      { feature: "accord:oud", label: "Accord Oud", shap_impact: 0.14, direction: "positive" },
      { feature: "mean_molecular_weight", label: "Masse molaire élevée", shap_impact: 0.09, direction: "positive" },
    ],
  },
  sillage: {
    score: 2.98,
    scale_min: 1,
    scale_max: 4,
    label: "Fort",
    base_value: 2.3,
    shap_drivers: [
      { feature: "canon:oud", label: "Bois d'Oud", shap_impact: 0.19, direction: "positive" },
    ],
  },
  seasonality: {
    winter_pct: 42,
    spring_pct: 15,
    summer_pct: 7,
    autumn_pct: 36,
    dominant_season: "winter",
    day_pct: 32,
    night_pct: 68,
    dominant_daypart: "night",
  },
  inference_ms: 11.4,
  cached: false,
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
    return sendJson(res, 200, [SAMPLE_DUPE_SUMMARY, SAMPLE_PERFUME_SUMMARY]);
  }
  if (p === "/api/v1/perfumes/trending") {
    const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") || 4)));
    const trendingItems = [
      { ...SAMPLE_PERFUME_SUMMARY, rank: 1, weekly_views: 42 },
      { ...SAMPLE_DUPE_SUMMARY, rank: 2, weekly_views: 29 },
    ].slice(0, limit);
    return sendJson(res, 200, {
      period: "2026-W53",
      source: "live_redis",
      items: trendingItems,
    });
  }
  if (p === "/api/v1/perfumes/families") {
    return sendJson(res, 200, [
      { olfactory_family: "amber_oriental", perfume_count: 15325, oriental_count: 2800, avg_longevity: 3.7, avg_sillage: 2.6 },
      { olfactory_family: "woody_spicy", perfume_count: 36021, oriental_count: 2100, avg_longevity: 3.4, avg_sillage: 2.4 },
      { olfactory_family: "floral_powdery", perfume_count: 31808, oriental_count: 1200, avg_longevity: 3.1, avg_sillage: 2.2 },
      { olfactory_family: "fresh_citrus", perfume_count: 41343, oriental_count: 900, avg_longevity: 2.7, avg_sillage: 2.0 },
      { olfactory_family: "gourmand", perfume_count: 15740, oriental_count: 887, avg_longevity: 3.6, avg_sillage: 2.5 },
    ]);
  }
  if (p === "/api/v1/perfumes/search") {
    const brandParam = (url.searchParams.get("brand") || "").toLowerCase().trim();
    const familyParam = (url.searchParams.get("olfactory_family") || "").toLowerCase().trim();
    const orientalParam = url.searchParams.get("is_oriental_house");
    const limit = Number(url.searchParams.get("limit") || 18);
    const offset = Number(url.searchParams.get("offset") || 0);

    let items = [SAMPLE_PERFUME_SUMMARY, SAMPLE_DUPE_SUMMARY];
    if (brandParam) {
      const tokens = brandParam.split(/\s+/).filter(Boolean);
      items = items.filter((item) =>
        tokens.every((t) => item.brand.toLowerCase().includes(t))
      );
    }
    if (familyParam) {
      items = items.filter((item) => item.olfactory_family === familyParam);
    }
    if (orientalParam === "true") {
      items = items.filter((item) => item.is_oriental_house);
    }

    return sendJson(res, 200, {
      query: url.searchParams.get("q"),
      total: items.length,
      limit,
      offset,
      items: items.slice(offset, offset + limit),
    });
  }
  if (p.match(/^\/api\/v1\/dupes\/[^/]+$/) || p.match(/^\/api\/v1\/perfumes\/[^/]+\/dupes$/)) {
    return sendJson(res, 200, SAMPLE_DUPES_RESPONSE);
  }
  if (p.match(/^\/api\/v1\/layering\/suggest\/[^/]+$/)) {
    return sendJson(res, 200, {
      reference_perfume_id: "53641",
      partners: [
        {
          perfume_id: "64948",
          slug: "lattafa-perfumes-badee-al-oud-oud-for-glory",
          name: "Bade'e Al Oud Oud for Glory",
          brand: "Lattafa Perfumes",
          year: 2020,
          gender: "unisex",
          concentration_type: "edp",
          olfactory_family: "amber_oriental",
          harmony_score: 88,
          verdict: "Accord Royal",
          recommended_role: "base",
          bridge_notes_fr: ["Safran", "Bois d'Oud"],
          top_synergy_fr: "Safran × Bois d'Oud",
          rating_score: 4.21,
          longevity_score: 4.05,
          sillage_score: 2.95,
        },
      ],
      inference_ms: 4.2,
    });
  }
  if (p.match(/^\/api\/v1\/perfumes\/[^/]+$/)) {
    return sendJson(res, 200, SAMPLE_PERFUME_DETAIL);
  }
  if (p.match(/^\/api\/v1\/predict\/performance\/[^/]+$/)) {
    return sendJson(res, 200, SAMPLE_PREDICTION);
  }
  if (p === "/api/v1/houses/oriental") {
    return sendJson(res, 200, [
      {
        brand: "Lattafa Perfumes",
        brand_normalized: "lattafa perfumes",
        perfume_count: 540,
        avg_rating: 4.15,
        avg_longevity: 3.7,
        avg_sillage: 2.6,
        total_popularity: 45000,
      },
      {
        brand: "French Avenue",
        brand_normalized: "french avenue",
        perfume_count: 85,
        avg_rating: 4.3,
        avg_longevity: 3.9,
        avg_sillage: 2.8,
        total_popularity: 12000,
      },
      {
        brand: "Armaf",
        brand_normalized: "armaf",
        perfume_count: 320,
        avg_rating: 4.1,
        avg_longevity: 3.8,
        avg_sillage: 2.7,
        total_popularity: 38000,
      },
    ]);
  }
  if (p === "/api/v1/houses/metadata") {
    const q = (url.searchParams.get("q") || "").toLowerCase().trim();
    const allHouses = [
      {
        brand_normalized: "lattafa perfumes",
        house_id: "lattafa-perfumes",
        house_name: "Lattafa Perfumes",
        country: "Émirats arabes unis",
        founded_year: 1980,
        house_type: "oriental",
        portrait:
          "Maison emblématique de Dubaï reconnue pour ses créations ambrées, boisées et gourmandes à fort sillage.",
        scento_perfume_count: 540,
        attribution: "Scento Open Perfume Database (CC BY 4.0)",
      },
      {
        brand_normalized: "initio parfums prives",
        house_id: "initio-parfums-prives",
        house_name: "Initio Parfums Prives",
        country: "France",
        founded_year: 2015,
        house_type: "niche",
        portrait:
          "Maison française de haute parfumerie spécialisée dans les élixirs magnétiques.",
        scento_perfume_count: 19,
        attribution: "Scento Open Perfume Database (CC BY 4.0)",
      },
    ];
    const filtered = q
      ? allHouses.filter(
          (h) =>
            h.house_name.toLowerCase().includes(q) ||
            h.brand_normalized.includes(q) ||
            h.house_id.includes(q)
        )
      : allHouses;
    return sendJson(res, 200, filtered);
  }
  if (p === "/api/v1/notes") {
    return sendJson(res, 200, [
      {
        note_name: "Agarwood (Oud)",
        note_slug: "agarwood-oud",
        perfume_count: 6800,
        top_count: 400,
        middle_count: 1900,
        base_count: 4500,
        primary_tier: "base",
        asset_path: "/ingredients/oud.webp",
        canonical_id: "oud",
        label_fr: "Bois d'Oud",
        olfactory_family: "amber_oriental",
        orb_color_hex: "#78350F",
      },
    ]);
  }
  return sendJson(res, 404, { detail: `Mock endpoint not found: ${p}` });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[mock-api-server] listening on http://127.0.0.1:${PORT}`);
});
