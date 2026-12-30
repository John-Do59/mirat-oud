"use client";

import React, { useMemo, useState } from "react";
import type { AppLocale } from "@/i18n/routing";
import {
  ArrowUpDown,
  Building2,
  Filter,
  GitCompareArrows,
  LayoutGrid,
  Loader2,
  Sparkles,
  Table2,
} from "lucide-react";
import type {
  ConcentrationType,
  DupeItem,
  DupeSearchResponse,
  FeedbackAggregateCount,
  FeedbackReasonTag,
  PerfumeDetail,
  UserFeedbackVote,
} from "@/lib/types";
import { GlassCard } from "@/components/glass/GlassCard";
import { DupeHouseArbitrageTable } from "@/components/perfume/DupeHouseArbitrageTable";
import { DupeChampionSpotlight } from "@/components/perfume/DupeChampionSpotlight";
import { DupeAlternativeCard } from "@/components/perfume/DupeAlternativeCard";

const DUPE_CONCENTRATION_PILLS_FR: { value: ConcentrationType | "all"; label: string }[] = [
  { value: "all", label: "Toutes" },
  { value: "extrait", label: "Extrait" },
  { value: "edp", label: "Eau de Parfum" },
  { value: "edp_intense", label: "EDP Intense" },
  { value: "elixir", label: "Élixir" },
  { value: "parfum", label: "Parfum" },
  { value: "oil_attar", label: "Attar / Huile" },
];

const DUPE_CONCENTRATION_PILLS_EN: { value: ConcentrationType | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "extrait", label: "Extrait" },
  { value: "edp", label: "Eau de Parfum" },
  { value: "edp_intense", label: "EDP Intense" },
  { value: "elixir", label: "Elixir" },
  { value: "parfum", label: "Parfum" },
  { value: "oil_attar", label: "Attar / Oil" },
];

interface PerfumeDupesSectionProps {
  perfume: PerfumeDetail;
  dupeData: DupeSearchResponse | null;
  selectedConc: ConcentrationType | "all";
  loadingDupes: boolean;
  dupeError: string | null;
  savedDupeIds: Set<string>;
  savingDupeId: string | null;
  userFeedbackMap?: Record<string, UserFeedbackVote>;
  feedbackAggregatesMap?: Record<string, FeedbackAggregateCount>;
  votingDupeId?: string | null;
  locale: AppLocale;
  onFilterConc: (conc: ConcentrationType | "all") => void;
  onToggleSaveDupe: (dupe: DupeItem) => void;
  onVoteDupe?: (
    targetPerfumeId: string,
    vote: 1 | -1 | null,
    reasonTag?: FeedbackReasonTag | null
  ) => void;
}

type DupeSortKey = "ai" | "longevity" | "rating";

export function PerfumeDupesSection({
  perfume,
  dupeData,
  selectedConc,
  loadingDupes,
  dupeError,
  savedDupeIds,
  savingDupeId,
  userFeedbackMap = {},
  feedbackAggregatesMap = {},
  votingDupeId = null,
  locale,
  onFilterConc,
  onToggleSaveDupe,
  onVoteDupe,
}: PerfumeDupesSectionProps) {
  const isEn = locale === "en";
  const numLocale = isEn ? "en-US" : "fr-FR";
  const dupeConcentrationPills = isEn ? DUPE_CONCENTRATION_PILLS_EN : DUPE_CONCENTRATION_PILLS_FR;

  const [sortBy, setSortBy] = useState<DupeSortKey>("ai");
  const [onePerHouse, setOnePerHouse] = useState(false);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  const displayedDupes = useMemo(() => {
    const raw = dupeData?.dupes ?? [];
    if (raw.length === 0) return [];
    const sorted = [...raw];
    if (sortBy === "longevity") {
      sorted.sort((a, b) => {
        const diff = (b.longevity_score ?? -1) - (a.longevity_score ?? -1);
        return diff !== 0 ? diff : b.similarity_score - a.similarity_score;
      });
    } else if (sortBy === "rating") {
      sorted.sort((a, b) => {
        const diff = (b.rating_score ?? -1) - (a.rating_score ?? -1);
        return diff !== 0 ? diff : b.similarity_score - a.similarity_score;
      });
    }
    if (!onePerHouse) return sorted;
    const seen = new Set<string>();
    return sorted.filter((d) => {
      const key = d.brand.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [dupeData, sortBy, onePerHouse]);

  const sortOptions: { key: DupeSortKey; label: string }[] = isEn
    ? [
        { key: "ai", label: "AI Match" },
        { key: "longevity", label: "Best Longevity" },
        { key: "rating", label: "Highest Rated" },
      ]
    : [
        { key: "ai", label: "Meilleur match IA" },
        { key: "longevity", label: "Meilleure tenue" },
        { key: "rating", label: "Mieux noté" },
      ];

  const championRibbon =
    sortBy === "longevity"
      ? isEn
        ? "#1 Longest Lasting Alternative"
        : "N°1 Meilleure Tenue"
      : sortBy === "rating"
        ? isEn
          ? "#1 Highest Rated Alternative"
          : "N°1 Mieux Noté"
        : isEn
          ? "Predicted Oriental Champion • #1"
          : "Champion Oriental Prédit • N°1";

  return (
    <GlassCard padding="lg" className="space-y-6" id="dupes-orientaux">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
            <GitCompareArrows className="h-3.5 w-3.5" />
            {isEn
              ? "Oriental Comparator • Olfactory Proximity"
              : "Comparateur Oriental • Proximité Olfactive"}
          </span>
          <h2 className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
            {isEn ? "Oriental Alternatives" : "Alternatives Orientales"}
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            {isEn ? (
              <>
                The closest Middle Eastern creations by olfactory DNA, with longevity and sillage
                deltas vs. <span className="text-white font-medium">{perfume.name}</span>. Filter
                by concentration to target an Extrait or Eau de Parfum.
              </>
            ) : (
              <>
                Les créations orientales les plus proches en ADN olfactif, avec écart de tenue et de
                sillage face à <span className="text-white font-medium">{perfume.name}</span>.
                Filtrez par concentration pour viser un Extrait ou une Eau de Parfum.
              </>
            )}
          </p>
        </div>
        {dupeData && (
          <span className="tabular-nums self-start lg:self-auto rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1 text-[11px] text-slate-300">
            {dupeData.total_candidates_scanned.toLocaleString(numLocale)}{" "}
            {isEn ? "Oriental creations compared" : "créations orientales comparées"}
          </span>
        )}
      </div>

      {/* Concentration Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 border-y border-white/10 py-3.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 mr-1">
          <Filter className="h-3.5 w-3.5 text-amber-300" />
          {isEn ? "Concentration:" : "Concentration :"}
        </span>
        {dupeConcentrationPills.map((pill) => {
          const active = selectedConc === pill.value;
          return (
            <button
              key={pill.value}
              type="button"
              onClick={() => onFilterConc(pill.value)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                active
                  ? "border border-amber-300/50 bg-amber-400/20 text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.2)]"
                  : "border border-white/12 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:text-white"
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Results */}
      {loadingDupes ? (
        <div className="flex items-center justify-center gap-3 py-12 text-sm text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-amber-300" />
          {isEn
            ? "Finding the closest Oriental matches…"
            : "Recherche des meilleures correspondances orientales…"}
        </div>
      ) : dupeError ? (
        <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {dupeError}
        </div>
      ) : dupeData && displayedDupes.length > 0 ? (
        <div className="space-y-6">
          {/* Multi-House Arbitrage & View Mode Toolbar */}
          {dupeData.dupes.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.025] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 mr-1">
                  <ArrowUpDown className="h-3.5 w-3.5 text-amber-300" />
                  {isEn ? "Sort:" : "Trier :"}
                </span>
                {sortOptions.map((opt) => {
                  const active = sortBy === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSortBy(opt.key)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? "border border-amber-300/45 bg-amber-400/18 text-amber-100"
                          : "border border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={onePerHouse}
                  onClick={() => setOnePerHouse((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                    onePerHouse
                      ? "border border-emerald-400/45 bg-emerald-500/15 text-emerald-100"
                      : "border border-white/10 bg-white/[0.03] text-slate-300 hover:border-amber-300/35 hover:text-amber-100"
                  }`}
                  title={
                    isEn
                      ? "Keep only the top creation per Oriental house (Lattafa vs Armaf vs Afnan…)"
                      : "Ne garder qu'une création par maison orientale (Lattafa vs Armaf vs Afnan…)"
                  }
                >
                  <Building2 className="h-3.5 w-3.5" />
                  {isEn ? "1 per house" : "1 / maison"}
                </button>
              </div>

              <div
                role="group"
                aria-label={isEn ? "Display mode" : "Mode d'affichage"}
                className="inline-flex items-center rounded-full border border-white/12 bg-white/[0.03] p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === "cards"}
                  onClick={() => setViewMode("cards")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                    viewMode === "cards"
                      ? "bg-amber-400/20 text-amber-100"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  {isEn ? "Cards" : "Cartes"}
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                    viewMode === "table"
                      ? "bg-amber-400/20 text-amber-100"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  {isEn ? "Compare table" : "Tableau comparatif"}
                </button>
              </div>
            </div>
          )}

          {viewMode === "table" ? (
            <div className="space-y-3">
              {onePerHouse && (
                <p className="text-xs text-emerald-200/90">
                  {isEn
                    ? `House-by-house view active (${displayedDupes.length} distinct Oriental houses compared).`
                    : `Arbitrage inter-maisons actif (${displayedDupes.length} maisons orientales distinctes comparées).`}
                </p>
              )}
              <DupeHouseArbitrageTable
                perfume={perfume}
                dupes={displayedDupes}
                locale={locale}
              />
            </div>
          ) : (
            <>
              <DupeChampionSpotlight
                perfume={perfume}
                champion={displayedDupes[0]}
                totalScanned={dupeData.total_candidates_scanned}
                ribbonLabel={championRibbon}
                isSaved={savedDupeIds.has(displayedDupes[0].perfume_id)}
                isBusy={savingDupeId === displayedDupes[0].perfume_id}
                userVote={userFeedbackMap[displayedDupes[0].perfume_id] ?? null}
                aggregate={feedbackAggregatesMap[displayedDupes[0].perfume_id] ?? null}
                isVoting={votingDupeId === displayedDupes[0].perfume_id}
                locale={locale}
                onToggleSave={onToggleSaveDupe}
                onVote={onVoteDupe}
              />

              {displayedDupes.length > 1 && (
                <div className="space-y-3">
                  <h3 className="font-display text-2xl font-medium text-white">
                    {isEn
                      ? `Other ranked Oriental alternatives (#2 to #${displayedDupes.length})`
                      : `Autres alternatives orientales classées (#2 à #${displayedDupes.length})`}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {displayedDupes.slice(1).map((dupe, idx) => (
                      <DupeAlternativeCard
                        key={dupe.perfume_id}
                        perfume={perfume}
                        dupe={dupe}
                        rank={idx + 2}
                        isSaved={savedDupeIds.has(dupe.perfume_id)}
                        isBusy={savingDupeId === dupe.perfume_id}
                        userVote={userFeedbackMap[dupe.perfume_id] ?? null}
                        aggregate={feedbackAggregatesMap[dupe.perfume_id] ?? null}
                        isVoting={votingDupeId === dupe.perfume_id}
                        locale={locale}
                        onToggleSave={onToggleSaveDupe}
                        onVote={onVoteDupe}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center space-y-2">
          <Sparkles className="h-6 w-6 text-amber-300 mx-auto" />
          <p className="text-sm font-medium text-white">
            {isEn
              ? "No Oriental alternative found for this concentration filter."
              : "Aucune alternative orientale trouvée pour ce filtre de concentration."}
          </p>
          <p className="text-xs text-slate-400">
            {isEn
              ? 'Try selecting "All" to display every Oriental alternative.'
              : "Essayez de sélectionner « Toutes » pour afficher l'ensemble des alternatives orientales."}
          </p>
          {selectedConc !== "all" && (
            <button
              type="button"
              onClick={() => onFilterConc("all")}
              className="mt-2 rounded-full border border-amber-300/40 bg-amber-400/15 px-4 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-400/25 cursor-pointer"
            >
              {isEn ? "Reset filter" : "Réinitialiser le filtre"}
            </button>
          )}
        </div>
      )}
    </GlassCard>
  );
}
