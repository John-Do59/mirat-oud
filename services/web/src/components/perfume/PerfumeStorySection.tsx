"use client";

import React, { useMemo, useState } from "react";
import type { AppLocale } from "@/i18n/routing";
import { BookOpen, Compass, Globe } from "lucide-react";
import type { PerfumeDetail } from "@/lib/types";
import {
  getFamilyDescription,
  getFamilyLabel,
  getOlfactoryTheme,
} from "@/lib/olfactory";
import type { getWearingGuide } from "@/lib/editorial";
import { GlassCard } from "@/components/glass/GlassCard";
import { SeasonalityBars } from "@/components/glass/SeasonalityBars";

type OlfactoryTheme = ReturnType<typeof getOlfactoryTheme>;
type WearingGuide = ReturnType<typeof getWearingGuide>;

interface PerfumeStorySectionProps {
  perfume: PerfumeDetail;
  theme: OlfactoryTheme;
  sommelierPortrait: string;
  brandStory: string | null;
  wearingGuide: WearingGuide;
  locale: AppLocale;
}

export function PerfumeStorySection({
  perfume,
  theme,
  sommelierPortrait,
  brandStory,
  wearingGuide,
  locale,
}: PerfumeStorySectionProps) {
  const isEn = locale === "en";
  const [expandStory, setExpandStory] = useState(false);

  const displayedStory = useMemo(() => {
    if (!brandStory) return null;
    if (expandStory || brandStory.length <= 420) return brandStory;
    return `${brandStory.slice(0, 420).trim()}…`;
  }, [brandStory, expandStory]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <GlassCard padding="lg" className="lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
              <BookOpen className="h-3.5 w-3.5" />
              {isEn ? "Editorial Story" : "Récit Éditorial"}
            </span>
            <h2 className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
              {displayedStory
                ? isEn
                  ? "House Story"
                  : "L'Histoire de la Maison"
                : isEn
                  ? "Spirit of the Fragrance"
                  : "L'Esprit de la Fragrance"}
            </h2>
          </div>
          {displayedStory && !isEn && (
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-slate-400">
              Texte officiel (VO)
            </span>
          )}
        </div>

        {displayedStory ? (
          <div className="space-y-3 text-sm leading-relaxed text-slate-300">
            <p>{displayedStory}</p>
            {brandStory && brandStory.length > 420 && (
              <button
                type="button"
                onClick={() => setExpandStory((v) => !v)}
                className="text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
              >
                {expandStory
                  ? isEn
                    ? "Collapse story"
                    : "Réduire le récit"
                  : isEn
                    ? "Read full story →"
                    : "Lire l'histoire complète →"}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3 text-sm leading-relaxed text-slate-300">
            <p>{sommelierPortrait}</p>
            <p className="text-xs text-slate-400">
              {isEn ? "Family " : "Famille "}
              <span className="text-slate-200">{getFamilyLabel(theme, locale)}</span> —{" "}
              {getFamilyDescription(theme, locale)}
            </p>
          </div>
        )}

        {perfume.house_metadata && (
          <div className="pt-4 border-t border-white/10 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-0.5 font-medium text-amber-200">
                <Globe className="h-3 w-3" />
                {isEn
                  ? `House of ${perfume.house_metadata.house_name}`
                  : `Maison ${perfume.house_metadata.house_name}`}
              </span>
              {perfume.house_metadata.country && (
                <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-slate-300">
                  {perfume.house_metadata.country}
                </span>
              )}
              {perfume.house_metadata.founded_year && (
                <span className="tabular-nums rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-slate-300">
                  {isEn
                    ? `Founded ${perfume.house_metadata.founded_year}`
                    : `Fondée en ${perfume.house_metadata.founded_year}`}
                </span>
              )}
              {perfume.house_metadata.house_type && (
                <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 capitalize text-slate-300">
                  {perfume.house_metadata.house_type}
                </span>
              )}
            </div>
            {perfume.house_metadata.portrait && (
              <p className="text-xs leading-relaxed text-slate-300">
                {perfume.house_metadata.portrait}
              </p>
            )}
          </div>
        )}
      </GlassCard>

      {/* Wearing Guide */}
      <GlassCard padding="lg" className="lg:col-span-5 space-y-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
            <Compass className="h-3.5 w-3.5" />
            {isEn ? "Wearing Guide" : "Guide de Port"}
          </span>
          <h2 className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
            {wearingGuide.occasionTitle}
          </h2>
          <p className="mt-1 text-xs text-slate-300">{wearingGuide.occasionSubtitle}</p>
        </div>

        <SeasonalityBars
          winterPct={wearingGuide.winterPct}
          springPct={wearingGuide.springPct}
          summerPct={wearingGuide.summerPct}
          autumnPct={wearingGuide.autumnPct}
          dayPct={wearingGuide.dayPct}
          nightPct={wearingGuide.nightPct}
          locale={locale}
        />
      </GlassCard>
    </div>
  );
}
