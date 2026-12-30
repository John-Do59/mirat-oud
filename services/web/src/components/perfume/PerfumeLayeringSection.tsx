"use client";

import React from "react";
import { Link } from "@/i18n/navigation";
import { ArrowRight, Clock, Layers, Sparkles, Wind } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { LayeringSuggestionsResponse, PerfumeDetail } from "@/lib/types";
import { getConcentrationLabel, getFamilyLabel, getOlfactoryTheme } from "@/lib/olfactory";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";

interface PerfumeLayeringSectionProps {
  perfume: PerfumeDetail;
  layeringSuggestions: LayeringSuggestionsResponse | null;
  locale: AppLocale;
}

const VERDICT_PILL_STYLES: Record<string, string> = {
  "Accord Royal": "border-emerald-400/45 bg-emerald-500/18 text-emerald-100",
  "Synergie Équilibrée": "border-amber-300/45 bg-amber-400/18 text-amber-100",
  "Mariage Audacieux": "border-sky-300/45 bg-sky-500/18 text-sky-100",
};

const VERDICT_EN: Record<string, string> = {
  "Accord Royal": "Royal Accord",
  "Synergie Équilibrée": "Balanced Synergy",
  "Mariage Audacieux": "Bold Pairing",
  "Doublon Redondant": "Redundant Pair",
  "Association Risquée": "Bold Contrast",
};

export function PerfumeLayeringSection({
  perfume,
  layeringSuggestions,
  locale,
}: PerfumeLayeringSectionProps) {
  const isEn = locale === "en";
  if (!layeringSuggestions || layeringSuggestions.partners.length === 0) return null;

  const partners = layeringSuggestions.partners.slice(0, 3);

  return (
    <GlassCard padding="lg" className="space-y-6" id="layering-oriental">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
            <Layers className="h-3.5 w-3.5" />
            {isEn
              ? "Oriental Layering • Synergy Engine"
              : "Layering Oriental • Synergie Olfactive"}
          </span>
          <h2 className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
            {isEn
              ? `Elevate ${perfume.name} with Layering`
              : `Sublimer ${perfume.name} en Layering`}
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            {isEn
              ? "Top Oriental partners calculated by note synergy (NPMI) and physical volatility order to build a custom signature."
              : "Les meilleurs partenaires orientaux calculés par synergie de notes (NPMI) et ordre de volatilité physique pour créer votre signature."}
          </p>
        </div>
        <Link
          href={`/predicteur?tab=layering&base=${encodeURIComponent(perfume.perfume_id)}`}
          className="self-start lg:self-auto inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/12 px-4 py-2 text-xs font-semibold text-amber-100 hover:border-amber-300/60 hover:bg-amber-400/20 transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          {isEn ? "Open Layering Simulator" : "Ouvrir le Simulateur de Layering"}
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {partners.map((partner) => {
          const pTheme = getOlfactoryTheme(partner.olfactory_family);
          const isPartnerBase = partner.recommended_role === "base";
          const baseId = isPartnerBase ? partner.perfume_id : perfume.perfume_id;
          const topId = isPartnerBase ? perfume.perfume_id : partner.perfume_id;
          const verdictStyle =
            VERDICT_PILL_STYLES[partner.verdict] ??
            "border-amber-300/35 bg-amber-400/12 text-amber-100";
          const verdictLabel = isEn
            ? VERDICT_EN[partner.verdict] ?? partner.verdict
            : partner.verdict;

          return (
            <div
              key={partner.perfume_id}
              className="glass-capsule glass-panel-hover rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                {/* Header badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${verdictStyle}`}
                  >
                    {verdictLabel}
                  </span>
                  <span className="tabular-nums rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-xs font-semibold text-amber-100">
                    {Math.round(partner.harmony_score)}/100
                  </span>
                </div>

                {/* Flacon + Identity */}
                <div className="flex items-start gap-3">
                  <Link
                    href={`/parfum/${partner.perfume_id}`}
                    className="glass-alcove flex h-20 w-16 shrink-0 items-center justify-center rounded-xl p-1"
                  >
                    <BottleSilhouette
                      family={partner.olfactory_family}
                      isOriental={true}
                      size="sm"
                    />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300/85 truncate">
                      {partner.brand}
                    </p>
                    <Link
                      href={`/parfum/${partner.perfume_id}`}
                      className="font-display block text-xl font-medium leading-tight text-white hover:text-amber-200 transition-colors truncate"
                    >
                      {partner.name}
                    </Link>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-300">
                      <span>{getFamilyLabel(pTheme, locale)}</span>
                      {partner.concentration_type !== "unknown" && (
                        <span>• {getConcentrationLabel(partner.concentration_type, locale)}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Recommended physical application order */}
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-200">
                  <span className="font-semibold text-amber-200">
                    {isPartnerBase
                      ? isEn
                        ? "1st layer (Base): "
                        : "1re couche (Base) : "
                      : isEn
                        ? "2nd layer (Top veil): "
                        : "2e couche (Voile) : "}
                  </span>
                  {isPartnerBase
                    ? isEn
                      ? `Apply ${partner.name} first, then ${perfume.name} on top.`
                      : `Appliquez ${partner.name} en base, puis ${perfume.name} par-dessus.`
                    : isEn
                      ? `Wear ${perfume.name} as base, finish with ${partner.name}.`
                      : `Portez ${perfume.name} en base, terminez par ${partner.name}.`}
                </div>

                {/* Bridge notes + synergy */}
                {partner.bridge_notes_fr.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">
                      {isEn ? "Bridge notes:" : "Notes ponts :"}
                    </span>
                    {partner.bridge_notes_fr.slice(0, 3).map((note) => (
                      <span
                        key={note}
                        className="rounded-full border border-amber-300/25 bg-amber-400/10 px-2 py-0.5 text-[10.5px] text-amber-100"
                      >
                        {note}
                      </span>
                    ))}
                  </div>
                )}

                {partner.top_synergy_fr && (
                  <p className="text-[11px] text-emerald-200/90 leading-snug">
                    ✦ {partner.top_synergy_fr}
                  </p>
                )}
              </div>

              {/* Metrics + Simulate CTA */}
              <div className="space-y-2.5 border-t border-white/10 pt-3">
                <div className="tabular-nums flex items-center gap-3 text-[11px] text-slate-300">
                  {partner.longevity_score !== null && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-amber-300" />
                      {partner.longevity_score.toFixed(1)}/5
                    </span>
                  )}
                  {partner.sillage_score !== null && (
                    <span className="inline-flex items-center gap-1">
                      <Wind className="h-3 w-3 text-sky-300" />
                      {partner.sillage_score.toFixed(1)}/4
                    </span>
                  )}
                </div>
                <Link
                  href={`/predicteur?tab=layering&base=${encodeURIComponent(baseId)}&top=${encodeURIComponent(topId)}`}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 transition-colors"
                >
                  {isEn ? "Simulate this duo" : "Simuler ce duo"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}
