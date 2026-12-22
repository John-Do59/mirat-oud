import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const catalogUrl = process.env.INTERNAL_CATALOG_API_URL || "http://127.0.0.1:8001";
    const mlUrl = process.env.INTERNAL_ML_SERVICE_URL || "http://127.0.0.1:8002";
    return [
      { source: "/api/v1/perfumes/:path*", destination: `${catalogUrl}/api/v1/perfumes/:path*` },
      { source: "/api/v1/notes/:path*", destination: `${catalogUrl}/api/v1/notes/:path*` },
      { source: "/api/v1/notes", destination: `${catalogUrl}/api/v1/notes` },
      { source: "/api/v1/houses/:path*", destination: `${catalogUrl}/api/v1/houses/:path*` },
      { source: "/api/v1/auth/:path*", destination: `${catalogUrl}/api/v1/auth/:path*` },
      { source: "/api/v1/dupes/:path*", destination: `${mlUrl}/api/v1/dupes/:path*` },
      { source: "/api/v1/predict/:path*", destination: `${mlUrl}/api/v1/predict/:path*` },
      { source: "/api/v1/layering/:path*", destination: `${mlUrl}/api/v1/layering/:path*` },
    ];
  },
};

export default withNextIntl(nextConfig);
