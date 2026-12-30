"use client";

import React from "react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { Bookmark, BookmarkCheck, Clock, Crown, Loader2, Wind } from "lucide-react";
import type {
  DupeItem,
  FeedbackAggregateCount,
  FeedbackReasonTag,
  PerfumeDetail,
  UserFeedbackVote,
} from "@/lib/types";
import { getConcentrationLabel, getFamilyLabel, getOlfactoryTheme } from "@/lib/olfactory";
import { localizeAccord } from "@/lib/editorial";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";
import { AutoFidelityBadge, DupePyramidMirror } from "@/components/perfume/DupePyramidMirror";
import {
  DeltaBadge,
  DupeCommunityBadge,
  DupePricingBadge,
} from "@/components/perfume/DupeMetaBadges";
import { RecommendationFeedbackPills } from "@/components/perfume/RecommendationFeedbackPills";

interface DupeChampionSpotlightProps {
  perfume: PerfumeDetail;
  champion: DupeItem;
  totalScanned: number;
  ribbonLabel: string;
  isSaved: boolean;
  isBusy: boolean;
  userVote: UserFeedbackVote | null;
  aggregate: FeedbackAggregateCount | null;
  isVoting: boolean;
  locale: AppLocale;
  onToggleSave: (dupe: DupeItem) => void;
  onVote?: (
    targetPerfumeId: string,
    vote: 1 | -1 | null,
    reasonTag?: FeedbackReasonTag | null
  ) => void;
}

export function DupeChampionSpotlight({
  perfume,
  champion,
  totalScanned,
  ribbonLabel,
  isSaved,
  isBusy,
  userVote,
  aggregate,
  isVoting,
  locale,
  onToggleSave,
  onVote,
}: DupeChampionSpotlightProps) {
  const isEn = locale === "en";
  const numLocale = isEn ? "en-US" : "fr-FR";
  const champTheme = getOlfactoryTheme(champion.olfactory_family);
  const champPct = Math.round(champion.similarity_score * 100);
  const champLonDelta =
    champion.longevity_score !== null && perfume.community.longevity_score !== null
      ? champion.longevity_score - perfume.community.longevity_score
      : null;
  const champSilDelta =
    champion.sillage_score !== null && perfume.community.sillage_score !== null
      ? champion.sillage_score - perfume.community.sillage_score
      : null;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-amber-300/45 bg-gradient-to-br from-amber-500/[0.14] via-[#0e1220]/80 to-[#090c16]/90 p-5 sm:p-7 shadow-[inset_0_1px_0_rgba(255,244,194,0.35),0_24px_64px_-20px_rgba(0,0,0,0.9),0_0_50px_-18px_rgba(245,158,11,0.35)]">
      {/* Top Champion Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/55 bg-gradient-to-r from-amber-400/25 to-amber-600/20 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-100">
          <Crown className="h-3.5 w-3.5 text-amber-300" />
          {ribbonLabel}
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
          <DupePricingBadge dupe={champion} locale={locale} />
          <DupeCommunityBadge dupe={champion} locale={locale} />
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
                  <strong className="text-white">{perfume.name}</strong>&apos;s olfactory profile,
                  sharing{" "}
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
                  <strong className="text-amber-200">{champion.name}</strong> se rapproche à{" "}
                  <strong className="text-white tabular-nums">{champPct} %</strong> du profil
                  olfactif de <strong className="text-white">{perfume.name}</strong>, avec{" "}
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
              <p className="mt-1 text-2xl font-semibold text-emerald-300">{champPct}%</p>
              <p className="text-[11px] text-slate-400">
                {getFamilyLabel(champTheme, locale)} • {isEn ? "#1 of " : "N°1 sur "}
                {totalScanned.toLocaleString(numLocale)}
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
                  {champion.longevity_score ? `${champion.longevity_score.toFixed(1)}/5` : "—"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wind className="h-3.5 w-3.5 text-sky-300" />
                  {champion.sillage_score ? `${champion.sillage_score.toFixed(1)}/4` : "—"}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <DeltaBadge delta={champLonDelta} label={isEn ? "Longevity" : "Tenue"} />
                <DeltaBadge delta={champSilDelta} label="Sillage" />
                {Math.abs(champLonDelta ?? 0) < 0.15 && Math.abs(champSilDelta ?? 0) < 0.15 && (
                  <span className="text-[11px] text-slate-400">
                    {isEn ? "Comparable performance" : "Performance équivalente"}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 3-Tier Mirror Pyramid (Top / Heart / Base) */}
          <DupePyramidMirror dupe={champion} referenceName={perfume.name} locale={locale} />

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
              disabled={isBusy}
              onClick={() => onToggleSave(champion)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                isSaved
                  ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                  : "border border-white/18 bg-white/[0.06] text-slate-100 hover:border-amber-300/45 hover:text-amber-100"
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
                  : "Duel sauvegardé"
                : isEn
                  ? "Save matchup"
                  : "Sauvegarder ce duel"}
            </button>
          </div>

          {onVote && (
            <div className="border-t border-white/10 pt-3">
              <RecommendationFeedbackPills
                feedbackType="dupe"
                locale={locale}
                userVote={userVote}
                aggregate={aggregate}
                busy={isVoting}
                onVote={(vote, reasonTag) => onVote(champion.perfume_id, vote, reasonTag)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
