import React from "react";
import {
  getFamilyDistribution,
  getFeaturedPerfumes,
  getOrientalHouses,
} from "@/lib/api";
import { HomeInteractive } from "@/components/home/HomeInteractive";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [featuredOriental, familyStats, orientalHouses] = await Promise.all([
    getFeaturedPerfumes({ oriental_only: true, limit: 8 }).catch(() => []),
    getFamilyDistribution().catch(() => []),
    getOrientalHouses(12).catch(() => []),
  ]);

  return (
    <HomeInteractive
      featuredOriental={featuredOriental}
      familyStats={familyStats}
      orientalHouses={orientalHouses}
    />
  );
}
