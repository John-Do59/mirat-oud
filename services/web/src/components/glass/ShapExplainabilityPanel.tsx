"use client";

import React, { useState } from "react";
import { Clock, Moon, Sparkles, Sun, Wind } from "lucide-react";
import type { PerformancePredictResponse, ShapDriver } from "@/lib/types";
import { SEASON_LABELS_FR } from "@/lib/olfactory";
import { GlassCard } from "./GlassCard";

interface ShapExplainabilityPanelProps {
  prediction: PerformancePredictResponse;
}

function ShapDriversList({ drivers, baseValue }: { drivers: ShapDriver[]; baseValue: number }) {
  const maxAbs = Math.max(0.08, ...drivers.map((d) => Math.abs(d.shap_impact)));

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Facteurs olfactifs &amp; structurels clés (TreeSHAP)</span>
        <span>Base marché : {baseValue.toFixed(2)}</span>
      </div>
      {drivers.map((driver) => {
        const pct = Math.min(100, Math.round((Math.abs(driver.shap_impact) / maxAbs) * 100));
        const isPos = driver.direction === "positive";
        return (
          <div key={driver.feature} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-200 truncate pr-2">{driver.label}</span>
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
  const [activeTab, setActiveTab] = useState<"longevity" | "sillage">("longevity");

  const lonPct = Math.round(((prediction.longevity.score - 1) / 4) * 100);
  const silPct = Math.round(((prediction.sillage.score - 1) / 3) * 100);
  const sea = prediction.seasonality;

  const seasons = [
    { key: "winter", label: "Hiver", pct: sea.winter_pct, color: "from-sky-400 to-indigo-400" },
    { key: "spring", label: "Printemps", pct: sea.spring_pct, color: "from-emerald-400 to-teal-300" },
    { key: "summer", label: "Été", pct: sea.summer_pct, color: "from-amber-300 to-yellow-200" },
    { key: "autumn", label: "Automne", pct: sea.autumn_pct, color: "from-orange-500 to-amber-400" },
  ];

  return (
    <GlassCard padding="lg" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
            <Sparkles className="h-3.5 w-3.5" />
            Intelligence ML • CatBoost v2 + TreeSHAP
          </span>
          <h2 className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
            Performances Prédites &amp; Explicabilité
          </h2>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-mono text-slate-300">
          Inférence {prediction.inference_ms.toFixed(1)} ms
        </span>
      </div>

      {/* Top gauges: Longevity + Sillage + Seasonality */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Longevity Gauge */}
        <div className="glass-capsule rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Clock className="h-4 w-4 text-amber-300" />
              Tenue estimée
            </span>
            <span className="text-xs font-semibold text-amber-200">
              {prediction.longevity.label}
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
              Sillage estimé
            </span>
            <span className="text-xs font-semibold text-sky-200">
              {prediction.sillage.label}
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
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Saison idéale</span>
            <span className="rounded-full border border-amber-300/30 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
              {SEASON_LABELS_FR[sea.dominant_season] || sea.dominant_season}
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            {seasons.map((s) => (
              <div key={s.key} className="flex items-center gap-2 text-[11px]">
                <span className="w-16 text-slate-300">{s.label}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${s.color}`}
                    style={{ width: `${Math.max(4, s.pct)}%` }}
                  />
                </div>
                <span className="w-9 text-right font-mono text-slate-300">{s.pct.toFixed(0)}%</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1">
              <Sun className="h-3.5 w-3.5 text-amber-300" /> Jour {sea.day_pct.toFixed(0)}%
            </span>
            <span className="inline-flex items-center gap-1">
              <Moon className="h-3.5 w-3.5 text-indigo-300" /> Nuit {sea.night_pct.toFixed(0)}%
            </span>
          </div>
        </div>
      </div>

      {/* SHAP Explainability Tabs */}
      <div className="border-t border-white/[0.1] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="text-sm text-slate-300">
            Quelles notes &amp; caractéristiques expliquent cette prédiction ?
          </p>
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
              SHAP Tenue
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
              SHAP Sillage
            </button>
          </div>
        </div>

        {activeTab === "longevity" ? (
          <ShapDriversList
            drivers={prediction.longevity.shap_drivers}
            baseValue={prediction.longevity.base_value}
          />
        ) : (
          <ShapDriversList
            drivers={prediction.sillage.shap_drivers}
            baseValue={prediction.sillage.base_value}
          />
        )}
      </div>
    </GlassCard>
  );
}
