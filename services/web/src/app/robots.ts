import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://miratoud.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/explorer", "/parfum/", "/confidentialite", "/mentions-legales"],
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
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
