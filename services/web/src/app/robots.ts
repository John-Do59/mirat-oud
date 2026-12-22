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
          "/en",
          "/explorer",
          "/en/explorer",
          "/parfum/",
          "/en/parfum/",
          "/maisons/",
          "/en/maisons/",
          "/familles/",
          "/en/familles/",
          "/confidentialite",
          "/en/confidentialite",
          "/mentions-legales",
          "/en/mentions-legales",
        ],
        disallow: [
          "/garde-robe",
          "/en/garde-robe",
          "/predicteur",
          "/en/predicteur",
          "/connexion",
          "/en/connexion",
          "/reinitialiser-mot-de-passe",
          "/en/reinitialiser-mot-de-passe",
          "/auth/",
          "/api/",
        ],
      },
    ],
    sitemap: sitemapUrls.length === 1 ? sitemapUrls[0] : sitemapUrls,
    host: SITE_URL,
  };
}
