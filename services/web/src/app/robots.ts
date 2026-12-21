import type { MetadataRoute } from "next";
import { SITE_URL, getSitemapChunkIds } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const sitemapUrls = getSitemapChunkIds().map((id) => `${SITE_URL}/sitemap/${id}.xml`);

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/explorer",
          "/parfum/",
          "/maisons/",
          "/familles/",
          "/confidentialite",
          "/mentions-legales",
        ],
        disallow: [
          "/garde-robe",
          "/predicteur",
          "/connexion",
          "/reinitialiser-mot-de-passe",
          "/auth/",
          "/api/",
        ],
      },
    ],
    sitemap: sitemapUrls.length === 1 ? sitemapUrls[0] : sitemapUrls,
    host: SITE_URL,
  };
}
