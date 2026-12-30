"use client";

import React from "react";
import { ArrowRight, Flame, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { TrendingPerfumesResponse } from "@/lib/types";
import { PerfumeCard } from "@/components/glass/PerfumeCard";
import { Reveal } from "@/components/motion/Reveal";
import { TextReveal } from "@/components/motion/TextReveal";

interface TrendingPerfumesStripProps {
  trendingData: TrendingPerfumesResponse | null;
  locale: AppLocale;
}

export function TrendingPerfumesStrip({
  trendingData,
  locale,
}: TrendingPerfumesStripProps) {
  const isEn = locale === "en";
  if (!trendingData || !Array.isArray(trendingData.items) || trendingData.items.length === 0) {
    return null;
  }

  const isLive = trendingData.source !== "featured_fallback";
  const weekNumber = (trendingData.period ?? "").split("-W")[1] ?? "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
              <Flame className="h-3.5 w-3.5" />
              {isEn ? "Weekly Pulse" : "Tendances de la Semaine"}
            </p>
            {weekNumber && (
              <span className="tabular-nums rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
                {isEn ? `Week ${weekNumber}` : `Semaine ${weekNumber}`}
              </span>
            )}
            <span
              className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-slate-300"
              title={
                isEn
                  ? "Anonymous weekly counter only — zero IP, zero cookie, zero tracking"
                  : "Compteur hebdomadaire agrégé anonyme — zéro IP, zéro cookie, zéro profilage"
              }
            >
              <ShieldCheck className="h-3 w-3 text-emerald-300" />
              {isLive
                ? isEn
                  ? "Live anonymous counter"
                  : "Compteur anonyme live"
                : isEn
                  ? "Most searched selection"
                  : "Sélection la plus recherchée"}
            </span>
          </div>
          <TextReveal
            as="h2"
            className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white"
          >
            {isEn ? "Most Searched This Week" : "Les Plus Recherchés Cette Semaine"}
          </TextReveal>
        </div>

        <Link
          href="/explorer"
          className="luxury-btn-feedback inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-300/40 hover:text-amber-100"
        >
          {isEn ? "Explore all 140k+ fragrances" : "Explorer les 140k+ parfums"}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {trendingData.items.slice(0, 4).map((item, idx) => (
          <Reveal
            key={item.perfume_id}
            delay={Math.min(idx * 0.05, 0.2)}
            className="h-full flex flex-col gap-2"
          >
            <div className="flex items-center justify-between px-1.5 text-[11px] tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-amber-300/45 bg-amber-400/18 text-[10px] font-bold text-amber-100">
                  #{item.rank}
                </span>
                {item.rank === 1
                  ? isEn
                    ? "Top trend"
                    : "N°1 de la semaine"
                  : isEn
                    ? "Trending"
                    : "En hausse"}
              </span>
              {item.weekly_views > 0 && (
                <span className="text-[10.5px] text-slate-400">
                  {item.weekly_views}{" "}
                  {isEn
                    ? item.weekly_views > 1
                      ? "lookups"
                      : "lookup"
                    : item.weekly_views > 1
                      ? "recherches"
                      : "recherche"}
                </span>
              )}
            </div>
            <div className="flex-1">
              <PerfumeCard perfume={item} locale={locale} />
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
