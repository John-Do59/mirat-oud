import type { MetadataRoute } from "next";
import { getFeaturedPerfumes } from "@/lib/api";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://miratoud.com";

// High-interest curated flagship fragrances always indexed even when API is offline at build time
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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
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
    },
  ];

  const perfumeIds = new Set<string>(ICONIC_PERFUME_IDS);

  try {
    const featured = await getFeaturedPerfumes({ limit: 50 });
    for (const p of featured) {
      if (p.perfume_id) {
        perfumeIds.add(String(p.perfume_id));
      }
    }
  } catch {
    // Graceful fallback during offline CI builds without catalog-api
  }

  const perfumeRoutes: MetadataRoute.Sitemap = Array.from(perfumeIds).map((id) => ({
    url: `${SITE_URL}/parfum/${id}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...perfumeRoutes];
}
