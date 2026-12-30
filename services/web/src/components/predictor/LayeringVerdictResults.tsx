"use client";

import React from "react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Droplets,
  Loader2,
  Sparkles,
} from "lucide-react";
import type {
  FeedbackAggregateCount,
  FeedbackReasonTag,
  LayeringSimulateResponse,
  UserFeedbackVote,
} from "@/lib/types";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { GlassCard } from "@/components/glass/GlassCard";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";
import { ShapExplainabilityPanel } from "@/components/glass/ShapExplainabilityPanel";
import { RecommendationFeedbackPills } from "@/components/perfume/RecommendationFeedbackPills";

const VERDICT_BADGE_STYLES: Record<string, string> = {
  "Accord Royal": "border-emerald-400/45 bg-emerald-500/18 text-emerald-100",
  "Synergie Équilibrée": "border-amber-300/45 bg-amber-400/18 text-amber-100",
  "Mariage Audacieux": "border-sky-300/45 bg-sky-500/18 text-sky-100",
  "Doublon Redondant": "border-rose-400/45 bg-rose-500/18 text-rose-100",
  "Association Risquée": "border-rose-400/45 bg-rose-500/18 text-rose-100",
};

function formatDelta(delta: number | null): string | null {
  if (delta === null) return null;
  const sign = delta >= 0 ? "+" : "";
  return `${sign}${delta.toFixed(2)}`;
}

interface LayeringVerdictResultsProps {
  result: LayeringSimulateResponse;
  locale: AppLocale;
  savingLayering: boolean;
  isCurrentLayeringSaved: boolean;
  saveFeedback: string | null;
  layeringVote: UserFeedbackVote | null;
  layeringAggregate: FeedbackAggregateCount | null;
  votingLayering: boolean;
  onSaveLayering: () => void;
  onVoteLayering: (vote: 1 | -1 | null, reasonTag?: FeedbackReasonTag | null) => void;
  onSwap: () => void;
}

export function LayeringVerdictResults({
  result,
  locale,
  savingLayering,
  isCurrentLayeringSaved,
  saveFeedback,
  layeringVote,
  layeringAggregate,
  votingLayering,
  onSaveLayering,
  onVoteLayering,
  onSwap,
}: LayeringVerdictResultsProps) {
  return (
    <div className="space-y-6">
      {/* Harmony Verdict + 4 Sub-Scores + Ritual */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassCard padding="lg" className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <DupeMatchRing similarityScore={result.harmony_score / 100} size={86} />
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                    VERDICT_BADGE_STYLES[result.verdict] ||
                    VERDICT_BADGE_STYLES["Synergie Équilibrée"]
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {result.verdict}
                </span>
                <h3 className="font-display mt-1.5 text-2xl sm:text-3xl font-medium text-white">
                  {result.base_perfume.name}{" "}
                  <span className="italic text-gold-gradient">×</span>{" "}
                  {result.top_perfume.name}
                </h3>
                <p className="mt-1 text-xs text-slate-300">{result.verdict_summary_fr}</p>
              </div>
            </div>

            {isSupabaseConfigured() && (
              <button
                type="button"
                disabled={savingLayering}
                onClick={onSaveLayering}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                  isCurrentLayeringSaved
                    ? "border-emerald-400/45 bg-emerald-500/18 text-emerald-100"
                    : "border-amber-300/40 bg-amber-400/14 text-amber-100 hover:bg-amber-400/24"
                }`}
              >
                {savingLayering ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isCurrentLayeringSaved ? (
                  <BookmarkCheck className="h-3.5 w-3.5" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
                {isCurrentLayeringSaved ? "Layering sauvegardé" : "Sauvegarder ce layering"}
              </button>
            )}
          </div>

          {saveFeedback && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-2.5 text-xs text-emerald-100">
              <span>{saveFeedback}</span>
              {isCurrentLayeringSaved && (
                <Link
                  href="/garde-robe?tab=predictions"
                  className="font-semibold text-amber-200 underline underline-offset-2 hover:text-amber-100"
                >
                  Voir ma Garde-Robe →
                </Link>
              )}
            </div>
          )}

          {isSupabaseConfigured() && (
            <div className="border-t border-white/10 pt-3">
              <RecommendationFeedbackPills
                feedbackType="layering"
                locale={locale}
                userVote={layeringVote}
                aggregate={layeringAggregate}
                busy={votingLayering}
                onVote={onVoteLayering}
              />
            </div>
          )}

          {/* 4 Transparent Sub-Scores */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 tabular-nums">
            {[
              { label: "Synergie Olfactive (PMI)", score: result.breakdown.synergy_npmi },
              { label: "Notes Ponts Communes", score: result.breakdown.bridge_notes },
              { label: "Architecture de Volatilité", score: result.breakdown.volatility_architecture },
              { label: "Complémentarité (Anti-Doublon)", score: result.breakdown.anti_redundancy },
            ].map((metric) => (
              <div key={metric.label} className="glass-capsule rounded-2xl p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{metric.label}</span>
                  <span className="font-semibold text-white">{Math.round(metric.score)}/100</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-300 to-emerald-300"
                    style={{ width: `${Math.max(6, Math.min(100, metric.score))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Bridge Notes & Learned Synergies */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-white/10 pt-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-200">
                Notes Ponts ({result.bridge_notes.length})
              </p>
              {result.bridge_notes.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {result.bridge_notes.map((n) => (
                    <span
                      key={n.canonical_id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/12 px-3 py-1 text-xs font-medium text-amber-100"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: n.orb_color_hex }}
                      />
                      {n.label_fr}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  Aucune note pont partagée — contraste net entre les deux couches.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300">
                Synergies Confirmées par la Data
              </p>
              {result.synergy_pairs.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {result.synergy_pairs.map((pair) => (
                    <li
                      key={`${pair.base_note_id}-${pair.top_note_id}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5"
                    >
                      <span>
                        {pair.base_note_fr} × {pair.top_note_fr}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-emerald-200">
                        +{pair.npmi.toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">
                  Association originale à dominante neutre.
                </p>
              )}
            </div>
          </div>

          {/* Warnings if any */}
          {result.warnings_fr.length > 0 && (
            <div className="space-y-2 border-t border-white/10 pt-4">
              {result.warnings_fr.map((warn) => (
                <p
                  key={warn}
                  className="flex items-start gap-2 rounded-2xl border border-amber-300/35 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-100"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
                  <span>{warn}</span>
                </p>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Right: Application Ritual + Performance Deltas */}
        <GlassCard padding="lg" className="lg:col-span-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
                <Droplets className="h-3.5 w-3.5" />
                Rituel d&apos;Application Conseillé
              </span>
              <h3 className="font-display mt-1 text-2xl font-medium text-white">
                Comment superposer ce duo
              </h3>
            </div>

            {result.ritual.should_swap_order && result.ritual.swap_reason_fr && (
              <div className="rounded-2xl border border-amber-300/40 bg-amber-400/15 p-3.5 text-xs text-amber-100 space-y-2">
                <p>{result.ritual.swap_reason_fr}</p>
                <button
                  type="button"
                  onClick={onSwap}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 cursor-pointer"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Inverser et recalculer
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="glass-capsule rounded-2xl p-3">
                <p className="text-[10px] uppercase tracking-wider text-amber-300/90">Base (1er)</p>
                <p className="font-medium text-white mt-0.5 truncate">{result.base_perfume.name}</p>
                <p className="text-slate-300 mt-1">{result.ritual.base_dosage_fr}</p>
              </div>
              <div className="glass-capsule rounded-2xl p-3">
                <p className="text-[10px] uppercase tracking-wider text-sky-300/90">Top (2e)</p>
                <p className="font-medium text-white mt-0.5 truncate">{result.top_perfume.name}</p>
                <p className="text-slate-300 mt-1">{result.ritual.top_dosage_fr}</p>
              </div>
            </div>

            <ol className="space-y-2.5 text-xs text-slate-200">
              {result.ritual.steps_fr.map((step) => (
                <li key={step} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5" />
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Combined Performance Deltas vs Base & Top */}
          <div className="border-t border-white/10 pt-4 space-y-2 tabular-nums">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Impact estimé du Layering
            </p>
            <div className="flex flex-wrap gap-2 text-xs">
              {result.longevity_delta_vs_base !== null && (
                <span className="rounded-full border border-white/14 bg-white/[0.05] px-3 py-1 text-slate-200">
                  Tenue vs {result.base_perfume.name} :{" "}
                  <strong
                    className={
                      result.longevity_delta_vs_base >= 0 ? "text-emerald-300" : "text-rose-300"
                    }
                  >
                    {formatDelta(result.longevity_delta_vs_base)}
                  </strong>
                </span>
              )}
              {result.sillage_delta_vs_base !== null && (
                <span className="rounded-full border border-white/14 bg-white/[0.05] px-3 py-1 text-slate-200">
                  Sillage vs {result.base_perfume.name} :{" "}
                  <strong
                    className={
                      result.sillage_delta_vs_base >= 0 ? "text-emerald-300" : "text-rose-300"
                    }
                  >
                    {formatDelta(result.sillage_delta_vs_base)}
                  </strong>
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 pt-1 text-xs">
              <Link
                href={`/parfum/${result.base_perfume.perfume_id}`}
                className="text-amber-200 hover:text-amber-100 underline underline-offset-4"
              >
                Fiche {result.base_perfume.name} →
              </Link>
              <Link
                href={`/parfum/${result.top_perfume.perfume_id}`}
                className="text-amber-200 hover:text-amber-100 underline underline-offset-4"
              >
                Fiche {result.top_perfume.name} →
              </Link>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Full Counterfactual CatBoost + TreeSHAP Performance Panel (100% DRY reuse!) */}
      <ShapExplainabilityPanel prediction={result.combined_prediction} />
    </div>
  );
}
