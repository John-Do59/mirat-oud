"use client";

import React, { useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  ArrowUpDown,
  Bookmark,
  BookmarkCheck,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Crown,
  Filter,
  GitCompareArrows,
  LayoutGrid,
  Loader2,
  Sparkles,
  Star,
  Table2,
  TrendingUp,
  Triangle,
  Wind,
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
import {
  CONCENTRATION_LABELS,
  getConcentrationLabel,
  getFamilyLabel,
  getOlfactoryTheme,
} from "@/lib/olfactory";
import { localizeAccord } from "@/lib/editorial";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";
import { AutoFidelityBadge, DupePyramidMirror } from "@/components/perfume/DupePyramidMirror";
import { DupeHouseArbitrageTable } from "@/components/perfume/DupeHouseArbitrageTable";
import { RecommendationFeedbackPills } from "@/components/perfume/RecommendationFeedbackPills";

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

function DeltaBadge({ delta, label }: { delta: number | null; label: string }) {
  if (delta === null || Math.abs(delta) < 0.15) return null;
  const positive = delta > 0;
  return (
    <span
      className={`tabular-nums inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        positive
          ? "border border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
          : "border border-white/12 bg-white/[0.05] text-slate-300"
      }`}
    >
      {positive ? "+" : ""}
      {delta.toFixed(1)} {label}
    </span>
  );
}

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
              {/* CHAMPION ORIENTAL #1 — QUANTIFIED SPOTLIGHT */}
              {(() => {
                const champion = displayedDupes[0];
                const champTheme = getOlfactoryTheme(champion.olfactory_family);
                const champPct = Math.round(champion.similarity_score * 100);
                const isChampSaved = savedDupeIds.has(champion.perfume_id);
                const isChampBusy = savingDupeId === champion.perfume_id;
                const champLonDelta =
                  champion.longevity_score !== null && perfume.community.longevity_score !== null
                    ? champion.longevity_score - perfume.community.longevity_score
                    : null;
                const champSilDelta =
                  champion.sillage_score !== null && perfume.community.sillage_score !== null
                    ? champion.sillage_score - perfume.community.sillage_score
                    : null;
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
                  <div className="relative overflow-hidden rounded-3xl border border-amber-300/45 bg-gradient-to-br from-amber-500/[0.14] via-[#0e1220]/80 to-[#090c16]/90 p-5 sm:p-7 shadow-[inset_0_1px_0_rgba(255,244,194,0.35),0_24px_64px_-20px_rgba(0,0,0,0.9),0_0_50px_-18px_rgba(245,158,11,0.35)]">
                    {/* Top Champion Ribbon */}
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                      <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/55 bg-gradient-to-r from-amber-400/25 to-amber-600/20 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-100">
                        <Crown className="h-3.5 w-3.5 text-amber-300" />
                        {championRibbon}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {champion.concentration_type !== "unknown" && (
                          <span className="rounded-full border border-amber-300/40 bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
                            {getConcentrationLabel(champion.concentration_type, locale)}
                          </span>
                        )}
                        <AutoFidelityBadge
                          tier={champion.auto_fidelity_tier}
                          curatedGrade={champion.curated_grade}
                          locale={locale}
                        />
                        {champion.pricing_comparison &&
                          champion.pricing_comparison.estimated_savings_eur !== null &&
                          champion.pricing_comparison.estimated_savings_eur > 5 && (
                            <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                              {isEn
                                ? `Est. savings: ~€${Math.round(champion.pricing_comparison.estimated_savings_eur)}`
                                : `Économie estimée : ~${Math.round(champion.pricing_comparison.estimated_savings_eur)} €`}
                              {champion.pricing_comparison.price_ratio &&
                              champion.pricing_comparison.price_ratio >= 1.2
                                ? isEn
                                  ? ` (${champion.pricing_comparison.price_ratio.toFixed(1)}× less)`
                                  : ` (${champion.pricing_comparison.price_ratio.toFixed(1).replace(".", ",")}× moins cher)`
                                : ""}
                            </span>
                          )}
                        {!champion.pricing_comparison &&
                          champion.price_per_100ml_eur !== null &&
                          champion.price_per_100ml_eur !== undefined && (
                            <span className="tabular-nums rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                              ~{Math.round(champion.price_per_100ml_eur)} € / 100 ml
                            </span>
                          )}
                        {champion.community_validated && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {isEn
                              ? `Community validated (${champion.community_up_votes} votes`
                              : `Validé communauté (${champion.community_up_votes} avis`}
                            {champion.community_approval_ratio
                              ? ` • ${Math.round(champion.community_approval_ratio * 100)}%`
                              : ""}
                            )
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                      {/* Bottle + Big Match Ring */}
                      <div className="lg:col-span-4 flex items-center justify-center gap-5 glass-alcove rounded-2xl p-5">
                        <Link href={`/parfum/${champion.perfume_id}`} className="shrink-0">
                          <BottleSilhouette
                            family={champion.olfactory_family}
                            isOriental={true}
                            size="md"
                          />
                        </Link>
                        <div className="flex flex-col items-center gap-2">
                          <DupeMatchRing similarityScore={champion.similarity_score} size={86} />
                          <span className="text-[11px] font-medium text-amber-200 text-center">
                            {isEn ? "Overall match" : "Ressemblance globale"}
                          </span>
                        </div>
                      </div>

                      {/* Identity + Quantified Proof Grid */}
                      <div className="lg:col-span-8 space-y-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-300/90">
                            {champion.brand}
                          </p>
                          <Link
                            href={`/parfum/${champion.perfume_id}`}
                            className="font-display block mt-0.5 text-3xl sm:text-4xl font-medium text-white hover:text-amber-100 transition-colors"
                          >
                            {champion.name}
                          </Link>
                          <p className="mt-2 text-sm leading-relaxed text-slate-200">
                            {isEn ? (
                              <>
                                <strong className="text-amber-200">{champion.name}</strong> matches{" "}
                                <strong className="text-white tabular-nums">{champPct}%</strong> of{" "}
                                <strong className="text-white">{perfume.name}</strong>&apos;s
                                olfactory profile, sharing{" "}
                                <strong className="text-white tabular-nums">
                                  {champion.shared_notes.length} note
                                  {champion.shared_notes.length > 1 ? "s" : ""}
                                </strong>{" "}
                                and{" "}
                                <strong className="text-white tabular-nums">
                                  {champion.shared_accords.length} accord
                                  {champion.shared_accords.length > 1 ? "s" : ""}
                                </strong>
                                .
                              </>
                            ) : (
                              <>
                                <strong className="text-amber-200">{champion.name}</strong> se
                                rapproche à{" "}
                                <strong className="text-white tabular-nums">{champPct} %</strong> du
                                profil olfactif de{" "}
                                <strong className="text-white">{perfume.name}</strong>, avec{" "}
                                <strong className="text-white tabular-nums">
                                  {champion.shared_notes.length} note
                                  {champion.shared_notes.length > 1 ? "s" : ""}
                                </strong>{" "}
                                et{" "}
                                <strong className="text-white tabular-nums">
                                  {champion.shared_accords.length} accord
                                  {champion.shared_accords.length > 1 ? "s" : ""}
                                </strong>{" "}
                                en commun.
                              </>
                            )}
                          </p>
                        </div>

                        {/* 3 Quantified Proof Tiles */}
                        <div className="tabular-nums grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="glass-capsule rounded-2xl p-3.5">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400">
                              {isEn ? "Olfactory Match Score" : "Score Profil Olfactif"}
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-emerald-300">
                              {champPct}%
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {getFamilyLabel(champTheme, locale)} •{" "}
                              {isEn ? "#1 of " : "N°1 sur "}
                              {dupeData.total_candidates_scanned.toLocaleString(numLocale)}
                            </p>
                          </div>

                          <div className="glass-capsule rounded-2xl p-3.5">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400">
                              {isEn ? "Shared Formula" : "Recette Partagée"}
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-amber-200">
                              {champion.shared_notes.length}{" "}
                              <span className="text-xs font-normal text-slate-300">notes</span>
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {champion.shared_accords.length > 0
                                ? champion.shared_accords
                                    .slice(0, 3)
                                    .map((a) => localizeAccord(a, locale))
                                    .join(" • ")
                                : isEn
                                  ? "Harmonized accords"
                                  : "Accords harmonisés"}
                            </p>
                          </div>

                          <div className="glass-capsule rounded-2xl p-3.5">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400">
                              {isEn ? "Longevity & Sillage" : "Tenue & Sillage"}
                            </p>
                            <div className="mt-1 flex items-center gap-3 text-sm font-semibold text-white">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5 text-amber-300" />
                                {champion.longevity_score
                                  ? `${champion.longevity_score.toFixed(1)}/5`
                                  : "—"}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Wind className="h-3.5 w-3.5 text-sky-300" />
                                {champion.sillage_score
                                  ? `${champion.sillage_score.toFixed(1)}/4`
                                  : "—"}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              <DeltaBadge
                                delta={champLonDelta}
                                label={isEn ? "Longevity" : "Tenue"}
                              />
                              <DeltaBadge delta={champSilDelta} label="Sillage" />
                              {Math.abs(champLonDelta ?? 0) < 0.15 &&
                                Math.abs(champSilDelta ?? 0) < 0.15 && (
                                  <span className="text-[11px] text-slate-400">
                                    {isEn ? "Comparable performance" : "Performance équivalente"}
                                  </span>
                                )}
                            </div>
                          </div>
                        </div>

                        {/* 3-Tier Mirror Pyramid (Top / Heart / Base) */}
                        <DupePyramidMirror
                          dupe={champion}
                          referenceName={perfume.name}
                          locale={locale}
                        />

                        {/* Champion Actions */}
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <Link
                            href={`/parfum/${champion.perfume_id}`}
                            className="inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-400 to-amber-600 px-5 py-2 text-xs font-semibold text-slate-950 shadow-[0_0_24px_rgba(245,158,11,0.35)] hover:from-amber-300 hover:to-amber-500 transition-all"
                          >
                            {isEn ? "Explore Champion #1 →" : "Découvrir le Champion N°1 →"}
                          </Link>
                          <button
                            type="button"
                            disabled={isChampBusy}
                            onClick={() => onToggleSaveDupe(champion)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                              isChampSaved
                                ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                                : "border border-white/18 bg-white/[0.06] text-slate-100 hover:border-amber-300/45 hover:text-amber-100"
                            }`}
                          >
                            {isChampBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : isChampSaved ? (
                              <BookmarkCheck className="h-3.5 w-3.5" />
                            ) : (
                              <Bookmark className="h-3.5 w-3.5" />
                            )}
                            {isChampSaved
                              ? isEn
                                ? "Matchup saved"
                                : "Duel sauvegardé"
                              : isEn
                                ? "Save matchup"
                                : "Sauvegarder ce duel"}
                          </button>
                        </div>

                        {onVoteDupe && (
                          <div className="border-t border-white/10 pt-3">
                            <RecommendationFeedbackPills
                              feedbackType="dupe"
                              locale={locale}
                              userVote={userFeedbackMap[champion.perfume_id] ?? null}
                              aggregate={feedbackAggregatesMap[champion.perfume_id] ?? null}
                              busy={votingDupeId === champion.perfume_id}
                              onVote={(vote, reasonTag) =>
                                onVoteDupe(champion.perfume_id, vote, reasonTag)
                              }
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* OTHER RANKED ALTERNATIVES (#2 to #N) */}
              {displayedDupes.length > 1 && (
                <div className="space-y-3">
                  <h3 className="font-display text-2xl font-medium text-white">
                    {isEn
                      ? `Other ranked Oriental alternatives (#2 to #${displayedDupes.length})`
                      : `Autres alternatives orientales classées (#2 à #${displayedDupes.length})`}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {displayedDupes.slice(1).map((dupe, idx) => {
                      const rank = idx + 2;
                      const dupeTheme = getOlfactoryTheme(dupe.olfactory_family);
                      const dupeConc =
                        CONCENTRATION_LABELS[dupe.concentration_type] ??
                        CONCENTRATION_LABELS.unknown;
                      const isSaved = savedDupeIds.has(dupe.perfume_id);
                      const isBusy = savingDupeId === dupe.perfume_id;

                      const lonDelta =
                        dupe.longevity_score !== null && perfume.community.longevity_score !== null
                          ? dupe.longevity_score - perfume.community.longevity_score
                          : null;
                      const silDelta =
                        dupe.sillage_score !== null && perfume.community.sillage_score !== null
                          ? dupe.sillage_score - perfume.community.sillage_score
                          : null;
                      const hasMirrorData = Boolean(
                        dupe.pyramid_comparison?.has_tiered_comparison ||
                          (dupe.extra_notes && dupe.extra_notes.length > 0) ||
                          (dupe.missing_notes && dupe.missing_notes.length > 0)
                      );

                      return (
                        <div
                          key={dupe.perfume_id}
                          className="glass-capsule glass-panel-hover rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
                        >
                          <div className="flex items-start gap-3.5">
                            <Link
                              href={`/parfum/${dupe.perfume_id}`}
                              className="glass-alcove flex h-24 w-20 shrink-0 items-center justify-center rounded-2xl p-1.5"
                            >
                              <BottleSilhouette
                                family={dupe.olfactory_family}
                                isOriental={true}
                                size="sm"
                              />
                            </Link>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="tabular-nums rounded-full border border-white/20 bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold text-white">
                                  #{rank}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    dupeConc.highlight
                                      ? "border border-amber-300/40 bg-amber-400/20 text-amber-100"
                                      : "border border-white/12 bg-white/[0.06] text-slate-300"
                                  }`}
                                >
                                  {dupeConc.short}
                                </span>
                                <span
                                  className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                                  style={{
                                    backgroundColor: dupeTheme.badgeBg,
                                    border: `1px solid ${dupeTheme.badgeBorder}`,
                                    color: dupeTheme.badgeText,
                                  }}
                                >
                                  {getFamilyLabel(dupeTheme, locale)}
                                </span>
                                <AutoFidelityBadge
                                  tier={dupe.auto_fidelity_tier}
                                  curatedGrade={dupe.curated_grade}
                                  locale={locale}
                                  compact
                                />
                                {dupe.pricing_comparison &&
                                  dupe.pricing_comparison.estimated_savings_eur !== null &&
                                  dupe.pricing_comparison.estimated_savings_eur > 5 && (
                                    <span className="tabular-nums rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                                      {isEn
                                        ? `~€${Math.round(dupe.pricing_comparison.estimated_savings_eur)} saved`
                                        : `~${Math.round(dupe.pricing_comparison.estimated_savings_eur)} € d'économie`}
                                    </span>
                                  )}
                                {!dupe.pricing_comparison &&
                                  dupe.price_per_100ml_eur !== null &&
                                  dupe.price_per_100ml_eur !== undefined && (
                                    <span className="tabular-nums rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-slate-200">
                                      ~{Math.round(dupe.price_per_100ml_eur)} € / 100 ml
                                    </span>
                                  )}
                                {dupe.community_validated && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                                    <CheckCircle2 className="h-3 w-3" />
                                    {isEn
                                      ? `Validated (${dupe.community_up_votes})`
                                      : `Validé (${dupe.community_up_votes})`}
                                  </span>
                                )}
                              </div>

                              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300/85 truncate">
                                {dupe.brand}
                              </p>
                              <Link
                                href={`/parfum/${dupe.perfume_id}`}
                                className="font-display block text-[22px] font-medium leading-tight text-white hover:text-amber-200 transition-colors truncate"
                              >
                                {dupe.name}
                              </Link>

                              <div className="tabular-nums flex flex-wrap items-center gap-3 text-[11px] text-slate-300 pt-0.5">
                                {dupe.rating_score && (
                                  <span className="inline-flex items-center gap-1">
                                    <Star className="h-3 w-3 text-amber-300" />
                                    {dupe.rating_score.toFixed(1)}
                                  </span>
                                )}
                                {dupe.longevity_score && (
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3 text-amber-300" />
                                    {dupe.longevity_score.toFixed(1)}/5
                                  </span>
                                )}
                                {dupe.sillage_score && (
                                  <span className="inline-flex items-center gap-1">
                                    <Wind className="h-3 w-3 text-sky-300" />
                                    {dupe.sillage_score.toFixed(1)}/4
                                  </span>
                                )}
                              </div>
                            </div>

                            <DupeMatchRing similarityScore={dupe.similarity_score} size={62} />
                          </div>

                          {/* Verdict Deltas vs Reference */}
                          {(lonDelta !== null || silDelta !== null) &&
                            (Math.abs(lonDelta ?? 0) >= 0.15 ||
                              Math.abs(silDelta ?? 0) >= 0.15) && (
                              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2">
                                <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-400">
                                  <TrendingUp className="h-3 w-3 text-amber-300" />
                                  vs {perfume.name} :
                                </span>
                                <DeltaBadge
                                  delta={lonDelta}
                                  label={isEn ? "Longevity" : "Tenue"}
                                />
                                <DeltaBadge delta={silDelta} label="Sillage" />
                              </div>
                            )}

                          {/* Shared Notes */}
                          {dupe.shared_notes.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1">
                                {isEn ? "Shared DNA:" : "ADN commun :"}
                              </span>
                              {dupe.shared_notes.slice(0, 6).map((noteName) => (
                                <span
                                  key={noteName}
                                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-slate-200"
                                >
                                  {noteName}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Native <details> Pyramid Mirror Disclosure */}
                          {hasMirrorData && (
                            <details className="mirat-disclosure rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                              <summary className="flex items-center justify-between gap-2 text-[11px] font-medium text-amber-200 hover:text-amber-100 transition-colors">
                                <span className="inline-flex items-center gap-1.5">
                                  <Triangle className="h-3 w-3 text-amber-300" />
                                  {isEn
                                    ? "Compare pyramid & differences"
                                    : "Comparer la pyramide & différences"}
                                </span>
                                <ChevronDown
                                  className="mirat-chevron h-3.5 w-3.5 text-amber-300/90"
                                  aria-hidden="true"
                                />
                              </summary>
                              <div className="pt-2.5">
                                <DupePyramidMirror
                                  dupe={dupe}
                                  referenceName={perfume.name}
                                  locale={locale}
                                  compact
                                />
                              </div>
                            </details>
                          )}

                          {/* Community Feedback Pills */}
                          {onVoteDupe && (
                            <div className="border-t border-white/8 pt-2.5">
                              <RecommendationFeedbackPills
                                feedbackType="dupe"
                                locale={locale}
                                compact
                                userVote={userFeedbackMap[dupe.perfume_id] ?? null}
                                aggregate={feedbackAggregatesMap[dupe.perfume_id] ?? null}
                                busy={votingDupeId === dupe.perfume_id}
                                onVote={(vote, reasonTag) =>
                                  onVoteDupe(dupe.perfume_id, vote, reasonTag)
                                }
                              />
                            </div>
                          )}

                          {/* Actions */}
                          <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                            <Link
                              href={`/parfum/${dupe.perfume_id}`}
                              className="text-xs font-medium text-amber-200 hover:text-amber-100 transition-colors"
                            >
                              {isEn ? "Explore fragrance →" : "Explorer la fiche →"}
                            </Link>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onToggleSaveDupe(dupe)}
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                isSaved
                                  ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                                  : "border border-white/15 bg-white/[0.05] text-slate-200 hover:border-amber-300/40 hover:text-amber-200"
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : isSaved ? (
                                <BookmarkCheck className="h-3.5 w-3.5" />
                              ) : (
                                <Bookmark className="h-3.5 w-3.5" />
                              )}
                              {isSaved
                                ? isEn
                                  ? "Matchup saved"
                                  : "Comparaison sauvée"
                                : isEn
                                  ? "Save matchup"
                                  : "Sauvegarder ce duel"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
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
