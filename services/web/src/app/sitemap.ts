import type { MetadataRoute } from "next";
import {
  getFeaturedPerfumes,
  getOrientalHouses,
  searchPerfumes,
} from "@/lib/api";
import {
  FAMILY_SEO_LIST,
  SITEMAP_MAX_PERFUMES,
  SITEMAP_PERFUMES_PER_CHUNK,
  SITE_URL,
  getSitemapChunkIds,
  slugifyBrand,
} from "@/lib/seo";

export const revalidate = 3600;

// High-interest curated flagship fragrances always indexed even if catalog-api is offline at build time
const ICONIC_PERFUME_IDS = [
  "84109", // Parfums de Marly Althaïr
  "75805", // Lattafa Khamrah
  "9828", // Creed Aventus
  "33519", // MFK Baccarat Rouge 540
  "53641", // Initio Oud for Greatness
  "64948", // Lattafa Bade'e Al Oud Oud for Glory
  "94713", // French Avenue Liquid Brun
  "34696", // Armaf Club de Nuit Intense Man
  "93628", // Lattafa Eclaire
  "70748", // Al Haramain Détour Noir
];

// Core Oriental houses fallback for offline CI builds
const FALLBACK_HOUSE_SLUGS = [
  "lattafa-perfumes",
  "french-avenue",
  "armaf",
  "afnan",
  "rasasi",
  "al-haramain-perfumes",
  "maison-alhambra",
  "paris-corner",
  "swiss-arabian",
  "amouage",
];

function computePerfumeLastModified(year: number | null | undefined, fallback: Date): Date {
  if (!year || year < 1990) return fallback;
  const clampedYear = Math.min(year, fallback.getUTCFullYear());
  if (clampedYear >= fallback.getUTCFullYear() - 1) {
    return fallback;
  }
  return new Date(Date.UTC(clampedYear, 11, 31));
}

export async function generateSitemaps(): Promise<Array<{ id: number }>> {
  return getSitemapChunkIds().map((id) => ({ id }));
}

export default async function sitemap({
  id,
}: {
  id: number;
}): Promise<MetadataRoute.Sitemap> {
  const chunkId = Number(id) || 0;
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  // Sitemap 0 carries static public pages + /familles/[slug] + /maisons/[slug]
  // Note: /garde-robe, /connexion, and /predicteur are strictly excluded.
  if (chunkId === 0) {
    entries.push(
      {
        url: `${SITE_URL}/`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 1.0,
      },
      {
        url: `${SITE_URL}/explorer`,
        lastModified: now,
        changeFrequency: "daily",
        priority: 0.9,
      },
      {
        url: `${SITE_URL}/confidentialite`,
        lastModified: now,
        changeFrequency: "yearly",
        priority: 0.3,
      },
      {
        url: `${SITE_URL}/mentions-legales`,
        lastModified: now,
        changeFrequency: "yearly",
        priority: 0.3,
      }
    );

    // Thematic family hub pages
    for (const fam of FAMILY_SEO_LIST) {
      entries.push({
        url: `${SITE_URL}/familles/${fam.slug}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.85,
      });
    }

    // Thematic house hub pages (all 71+ Oriental houses, plus flagship fallback)
    const houseSlugs = new Set<string>(FALLBACK_HOUSE_SLUGS);
    try {
      const orientalHouses = await getOrientalHouses(100);
      for (const h of orientalHouses) {
        const s = slugifyBrand(h.brand);
        if (s) houseSlugs.add(s);
      }
    } catch {
      // Offline build fallback
    }

    for (const slug of houseSlugs) {
      entries.push({
        url: `${SITE_URL}/maisons/${slug}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.85,
      });
    }
  }

  // Paginated perfume slice for this sitemap chunk (up to SITEMAP_MAX_PERFUMES total)
  const chunkStart = chunkId * SITEMAP_PERFUMES_PER_CHUNK;
  const chunkEnd = Math.min(SITEMAP_MAX_PERFUMES, chunkStart + SITEMAP_PERFUMES_PER_CHUNK);
  const targetCount = Math.max(0, chunkEnd - chunkStart);

  const perfumeMap = new Map<string, Date>();

  if (chunkId === 0) {
    for (const iconicId of ICONIC_PERFUME_IDS) {
      perfumeMap.set(iconicId, now);
    }
    try {
      const featured = await getFeaturedPerfumes({ limit: 50 });
      for (const p of featured) {
        if (p.perfume_id) {
          perfumeMap.set(String(p.perfume_id), computePerfumeLastModified(p.year, now));
        }
      }
    } catch {
      // Graceful offline fallback
    }
  }

  // Fetch top perfumes in batches of 100 (API max limit) up to targetCount
  const batchSize = 100;
  for (let fetched = 0; fetched < targetCount; fetched += batchSize) {
    const offset = chunkStart + fetched;
    const limit = Math.min(batchSize, targetCount - fetched);
    try {
      const res = await searchPerfumes({
        sort_by: "popularity",
        limit,
        offset,
      });
      if (!res.items || res.items.length === 0) break;
      for (const item of res.items) {
        if (item.perfume_id && !perfumeMap.has(String(item.perfume_id))) {
          perfumeMap.set(
            String(item.perfume_id),
            computePerfumeLastModified(item.year, now)
          );
        }
      }
      if (res.items.length < limit) break;
    } catch {
      break;
    }
  }

  for (const [perfumeId, lastMod] of perfumeMap.entries()) {
    entries.push({
      url: `${SITE_URL}/parfum/${perfumeId}`,
      lastModified: lastMod,
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  return entries;
}
