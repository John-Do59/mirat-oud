import React from "react";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing, type AppLocale } from "@/i18n/routing";
import {
  getFamilyDistribution,
  getFeaturedPerfumes,
  getOrientalHouses,
  getTrendingPerfumes,
} from "@/lib/api";
import { HomeInteractive } from "@/components/home/HomeInteractive";

export const dynamic = "force-dynamic";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  setRequestLocale(locale);

  const [featuredOriental, familyStats, orientalHouses, trendingData] = await Promise.all([
    getFeaturedPerfumes({ oriental_only: true, limit: 8 }).catch(() => []),
    getFamilyDistribution().catch(() => []),
    getOrientalHouses(12).catch(() => []),
    getTrendingPerfumes({ limit: 4 }).catch(() => null),
  ]);

  return (
    <HomeInteractive
      featuredOriental={featuredOriental}
      familyStats={familyStats}
      orientalHouses={orientalHouses}
      trendingData={trendingData}
    />
  );
}
