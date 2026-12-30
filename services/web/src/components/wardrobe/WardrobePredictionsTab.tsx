"use client";

import React from "react";
import { Link } from "@/i18n/navigation";
import { FlaskConical, Trash2 } from "lucide-react";
import type { SavedPredictionRow } from "@/lib/types";
import {
  CONCENTRATION_LABELS,
  GENDER_LABELS_FR,
  SEASON_LABELS_FR,
  getOlfactoryTheme,
} from "@/lib/olfactory";
import { GlassCard } from "@/components/glass/GlassCard";

interface WardrobePredictionsTabProps {
  predictions: SavedPredictionRow[];
  onDeletePrediction: (rowId: number) => void;
}

export function WardrobePredictionsTab({
  predictions,
  onDeletePrediction,
}: WardrobePredictionsTabProps) {
  return (
    <div className="space-y-4">
      {predictions.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {predictions.map((pred) => {
            const pTheme = getOlfactoryTheme(pred.olfactory_family);
            const allNotes = [...pred.top_notes, ...pred.middle_notes, ...pred.base_notes].slice(
              0,
              8
            );
            return (
              <GlassCard key={pred.id} padding="md" className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {pred.formula_hash.startsWith("layering:") && (
                        <span className="inline-block rounded-full border border-amber-300/45 bg-amber-400/18 px-2.5 py-0.5 text-[10px] font-semibold text-amber-100">
                          Layering Oriental
                        </span>
                      )}
                      <span
                        className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: pTheme.badgeBg,
                          border: `1px solid ${pTheme.badgeBorder}`,
                          color: pTheme.badgeText,
                        }}
                      >
                        {pTheme.labelFr}
                      </span>
                      <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-300">
                        {CONCENTRATION_LABELS[pred.concentration_type]?.short ??
                          pred.concentration_type}
                      </span>
                      <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-300">
                        {GENDER_LABELS_FR[pred.gender] ?? pred.gender}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-medium text-white truncate pt-0.5">
                      {pred.formula_label}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {new Date(pred.created_at).toLocaleDateString("fr-FR", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePrediction(pred.id)}
                    aria-label={`Supprimer la prédiction ${pred.formula_label}`}
                    className="rounded-full p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Tenue</p>
                    <p className="font-mono text-sm font-bold text-amber-200 mt-0.5">
                      {Number(pred.longevity_score).toFixed(2)}/5
                    </p>
                    <p className="text-[10px] text-slate-300 truncate">{pred.longevity_label}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Sillage</p>
                    <p className="font-mono text-sm font-bold text-amber-200 mt-0.5">
                      {Number(pred.sillage_score).toFixed(2)}/4
                    </p>
                    <p className="text-[10px] text-slate-300 truncate">{pred.sillage_label}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Saison</p>
                    <p className="text-xs font-semibold text-white mt-1">
                      {SEASON_LABELS_FR[pred.dominant_season] ?? pred.dominant_season}
                    </p>
                    <p className="text-[10px] text-slate-300 capitalize">
                      {pred.dominant_daypart === "night" ? "Soirée / Nuit" : "Journée"}
                    </p>
                  </div>
                </div>

                {allNotes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {allNotes.map((n) => (
                      <span
                        key={n}
                        className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-slate-300"
                      >
                        {n}
                      </span>
                    ))}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      ) : (
        <GlassCard padding="lg" className="text-center space-y-3">
          <FlaskConical className="h-7 w-7 text-amber-300 mx-auto" />
          <h2 className="text-lg font-semibold text-white">Aucune prédiction IA enregistrée</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Lancez une estimation dans le Studio Prédictif IA ou sauvegardez un duo depuis le
            Simulateur de Layering Oriental pour le retrouver ici.
          </p>
          <Link
            href="/predicteur"
            className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-amber-400/20 px-5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 transition-colors"
          >
            Ouvrir le Studio Prédictif IA →
          </Link>
        </GlassCard>
      )}
    </div>
  );
}
