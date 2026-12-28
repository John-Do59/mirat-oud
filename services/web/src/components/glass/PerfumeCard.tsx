import React from "react";
import Link from "next/link";
import { Clock, Sparkles, Star, Wind } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { PerfumeSummary } from "@/lib/types";
import {
  CONCENTRATION_LABELS,
  getAccordColor,
  getFamilyHeroIngredient,
  getFamilyLabel,
  getGenderLabel,
  getOlfactoryTheme,
  getSeasonLabel,
} from "@/lib/olfactory";
import { localizeAccord } from "@/lib/editorial";
import { buildLocalizedPath } from "@/lib/seo";
import { BottleSilhouette } from "./BottleSilhouette";
import { TiltSpotlightCard } from "@/components/motion/TiltSpotlightCard";

interface PerfumeCardProps {
  perfume: PerfumeSummary;
  locale?: AppLocale;
}

export function PerfumeCard({ perfume, locale = "fr" }: PerfumeCardProps) {
  const theme = getOlfactoryTheme(perfume.olfactory_family);
  const conc = CONCENTRATION_LABELS[perfume.concentration_type] || CONCENTRATION_LABELS.unknown;
  const accordWidths = [100, 74, 52];
  const isEn = locale === "en";

  return (
    <TiltSpotlightCard
      accentColor={`${theme.orbPrimary}38`}
      maxTilt={4.5}
      className="h-full rounded-3xl"
    >
      <Link
        href={buildLocalizedPath(`/parfum/${perfume.perfume_id}`, locale)}
        className="glass-panel glass-panel-hover perfume-liquid-card group relative flex h-full flex-col overflow-hidden rounded-3xl p-4 sm:p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 active:scale-[0.99] transition-transform duration-150"
      >
        {/* Soft internal chromatic liquid-glass aura behind the flacon (pure radial-gradient, zero square GPU clip artifacts) */}
        <div
          aria-hidden="true"
          className="perfume-card-orb pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-500 ease-out"
          style={{
            background: `radial-gradient(220px circle at 18% 18%, ${theme.orbPrimary} 0%, transparent 72%)`,
          }}
        />
        {/* Fine crystalline top-edge specular reflection */}
        <div
          aria-hidden="true"
          className="perfume-card-specular pointer-events-none absolute inset-x-6 top-0 h-px"
        />

      {/* Top editorial style line */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wide"
          style={{
            backgroundColor: theme.badgeBg,
            border: `1px solid ${theme.badgeBorder}`,
            color: theme.badgeText,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={theme.iconAsset}
            alt={getFamilyHeroIngredient(theme, locale)}
            width={16}
            height={16}
            loading="lazy"
            className="h-4 w-4 object-contain"
          />
          {getFamilyLabel(theme, locale)}
        </span>

        <div className="flex items-center gap-1.5">
          {perfume.concentration_type !== "unknown" && (
            <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-slate-200">
              {conc.short}
            </span>
          )}
          {perfume.is_oriental_house && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
              <Sparkles className="h-2.5 w-2.5" />
              Oriental
            </span>
          )}
        </div>
      </div>

      {/* Middle: Flacon Alcove + Haute Parfumerie Serif Identity */}
      <div className="relative z-10 mt-3.5 mb-4 flex flex-1 items-start gap-3.5">
        <div className="glass-alcove relative flex h-28 w-20 shrink-0 items-center justify-center overflow-clip rounded-2xl p-2 isolate">
          <div
            aria-hidden="true"
            className="perfume-alcove-halo pointer-events-none"
            style={{
              background: `radial-gradient(circle at 50% 48%, ${theme.orbPrimary} 0%, transparent 72%)`,
            }}
          />
          <BottleSilhouette
            family={perfume.olfactory_family}
            isOriental={perfume.is_oriental_house}
            size="sm"
            className="relative z-10 transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:scale-110"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300/90 truncate">
            {perfume.brand}
          </p>
          <h3 className="font-display text-[24px] font-semibold leading-[1.12] tracking-[0.01em] text-white group-hover:text-amber-100 transition-colors line-clamp-2">
            {perfume.name}
          </h3>
          <p className="text-xs text-slate-300">
            {getGenderLabel(perfume.gender, locale)}
            {perfume.year ? ` • ${perfume.year}` : ""}
            {perfume.dominant_season
              ? ` • ${getSeasonLabel(perfume.dominant_season, locale)}`
              : ""}
          </p>

          {/* Sommelier-inspired 3-stripe accord signature */}
          {perfume.top_accords.length > 0 && (
            <div className="pt-2 space-y-1.5">
              {perfume.top_accords.slice(0, 3).map((acc, idx) => {
                const color = getAccordColor(acc);
                return (
                  <div key={acc} className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.10]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${accordWidths[idx] ?? 45}%`,
                          background: `linear-gradient(90deg, ${color}85 0%, ${color} 100%)`,
                        }}
                      />
                    </div>
                    <span className="w-28 truncate text-right text-[11px] font-medium capitalize text-slate-200">
                      {localizeAccord(acc, locale)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom metrics bar */}
      <div className="relative z-10 mt-auto tabular-nums flex items-center justify-between border-t border-white/[0.10] pt-3 text-xs font-medium text-slate-200">
        <span className="inline-flex items-center gap-1" title={isEn ? "Community rating" : "Note communauté"}>
          <Star className="h-3.5 w-3.5 text-amber-400" />
          <span className="font-medium text-white">
            {perfume.rating_score ? perfume.rating_score.toFixed(2) : "—"}
          </span>
        </span>
        <span className="inline-flex items-center gap-1" title={isEn ? "Average longevity (1–5)" : "Tenue moyenne (1–5)"}>
          <Clock className="h-3.5 w-3.5 text-amber-300/85" />
          {perfume.longevity_score ? `${perfume.longevity_score.toFixed(1)}/5` : "—"}
        </span>
        <span className="inline-flex items-center gap-1" title={isEn ? "Average sillage (1–4)" : "Sillage moyen (1–4)"}>
          <Wind className="h-3.5 w-3.5 text-sky-300/85" />
          {perfume.sillage_score ? `${perfume.sillage_score.toFixed(1)}/4` : "—"}
        </span>
      </div>
      </Link>
    </TiltSpotlightCard>
  );
}
