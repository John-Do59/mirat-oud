"use client";

import React, { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Clock, Sparkles, Wind } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { PerformancePredictResponse, ShapDriver } from "@/lib/types";
import { getSeasonLabel } from "@/lib/olfactory";
import { localizeMlLabel } from "@/lib/editorial";
import { GlassCard } from "./GlassCard";
import { SeasonalityBars } from "./SeasonalityBars";

interface ShapExplainabilityPanelProps {
  prediction: PerformancePredictResponse;
}

function ShapDriversList({
  drivers,
  baseValue,
  locale,
  topDriversLabel,
  catalogMeanLabel,
}: {
  drivers: ShapDriver[];
  baseValue: number;
  locale: AppLocale;
  topDriversLabel: string;
  catalogMeanLabel: string;
}) {
  const maxAbs = Math.max(0.08, ...drivers.map((d) => Math.abs(d.shap_impact)));

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>{topDriversLabel}</span>
        <span>
          {catalogMeanLabel} : {baseValue.toFixed(2)}
        </span>
      </div>
      {drivers.map((driver) => {
        const pct = Math.min(100, Math.round((Math.abs(driver.shap_impact) / maxAbs) * 100));
        const isPos = driver.direction === "positive";
        return (
          <div key={driver.feature} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-200 truncate pr-2">
                {localizeMlLabel(driver.label, locale)}
              </span>
              <span
                className={`font-mono font-semibold shrink-0 ${
                  isPos ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {driver.shap_impact >= 0 ? "+" : ""}
                {driver.shap_impact.toFixed(3)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className={`h-full rounded-full ${
                  isPos
                    ? "bg-gradient-to-r from-emerald-500/80 to-amber-300"
                    : "bg-gradient-to-r from-rose-500/80 to-fuchsia-400"
                }`}
                style={{ width: `${Math.max(8, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ShapExplainabilityPanel({ prediction }: ShapExplainabilityPanelProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("shap");
  const [activeTab, setActiveTab] = useState<"longevity" | "sillage">("longevity");

  const lonPct = Math.round(((prediction.longevity.score - 1) / 4) * 100);
  const silPct = Math.round(((prediction.sillage.score - 1) / 3) * 100);
  const sea = prediction.seasonality;

  return (
    <GlassCard padding="lg" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
            <Sparkles className="h-3.5 w-3.5" />
            {t("eyebrow")}
          </span>
          <h2 className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
            {t("title")}
          </h2>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] text-slate-300">
          {t("badge")}
        </span>
      </div>

      {/* Top gauges: Longevity + Sillage + Seasonality */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Longevity Gauge */}
        <div className="glass-capsule rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Clock className="h-4 w-4 text-amber-300" />
              {t("longevity")}
            </span>
            <span className="text-xs font-semibold text-amber-200">
              {localizeMlLabel(prediction.longevity.label, locale)}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-white">
              {prediction.longevity.score.toFixed(2)}
            </span>
            <span className="text-xs text-slate-400">/ 5.0</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-200"
              style={{ width: `${Math.max(8, Math.min(100, lonPct))}%` }}
            />
          </div>
        </div>

        {/* Sillage Gauge */}
        <div className="glass-capsule rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Wind className="h-4 w-4 text-sky-300" />
              {t("sillage")}
            </span>
            <span className="text-xs font-semibold text-sky-200">
              {localizeMlLabel(prediction.sillage.label, locale)}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-white">
              {prediction.sillage.score.toFixed(2)}
            </span>
            <span className="text-xs text-slate-400">/ 4.0</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-300 to-indigo-200"
              style={{ width: `${Math.max(8, Math.min(100, silPct))}%` }}
            />
          </div>
        </div>

        {/* Dominant Season + Day/Night */}
        <div className="glass-capsule rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-300">{t("idealSeason")}</span>
            <span className="rounded-full border border-amber-300/30 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
              {getSeasonLabel(sea.dominant_season, locale)}
            </span>
          </div>
          <SeasonalityBars
            winterPct={sea.winter_pct}
            springPct={sea.spring_pct}
            summerPct={sea.summer_pct}
            autumnPct={sea.autumn_pct}
            dayPct={sea.day_pct}
            nightPct={sea.night_pct}
            compact
            showDayNightBar={false}
            locale={locale}
          />
        </div>
      </div>

      {/* SHAP Explainability Tabs */}
      <div className="border-t border-white/[0.1] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="text-sm text-slate-300">{t("question")}</p>
          <div className="inline-flex rounded-full border border-white/12 bg-white/[0.04] p-1">
            <button
              type="button"
              onClick={() => setActiveTab("longevity")}
              className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "longevity"
                  ? "bg-amber-400/25 text-amber-100 border border-amber-300/35"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {t("longevityDrivers")}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("sillage")}
              className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "sillage"
                  ? "bg-sky-400/25 text-sky-100 border border-sky-300/35"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {t("sillageDrivers")}
            </button>
          </div>
        </div>

        {activeTab === "longevity" ? (
          <ShapDriversList
            drivers={prediction.longevity.shap_drivers}
            baseValue={prediction.longevity.base_value}
            locale={locale}
            topDriversLabel={t("topDrivers")}
            catalogMeanLabel={t("catalogMean")}
          />
        ) : (
          <ShapDriversList
            drivers={prediction.sillage.shap_drivers}
            baseValue={prediction.sillage.base_value}
            locale={locale}
            topDriversLabel={t("topDrivers")}
            catalogMeanLabel={t("catalogMean")}
          />
        )}
      </div>
    </GlassCard>
  );
}
