"use client";

import React from "react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  Clock,
  Loader2,
  Star,
  TrendingUp,
  Triangle,
  Wind,
} from "lucide-react";
import type {
  DupeItem,
  FeedbackAggregateCount,
  FeedbackReasonTag,
  PerfumeDetail,
  UserFeedbackVote,
} from "@/lib/types";
import { CONCENTRATION_LABELS, getFamilyLabel, getOlfactoryTheme } from "@/lib/olfactory";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";
import { AutoFidelityBadge, DupePyramidMirror } from "@/components/perfume/DupePyramidMirror";
import {
  DeltaBadge,
  DupeCommunityBadge,
  DupePricingBadge,
} from "@/components/perfume/DupeMetaBadges";
import { RecommendationFeedbackPills } from "@/components/perfume/RecommendationFeedbackPills";

interface DupeAlternativeCardProps {
  perfume: PerfumeDetail;
  dupe: DupeItem;
  rank: number;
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

export function DupeAlternativeCard({
  perfume,
  dupe,
  rank,
  isSaved,
  isBusy,
  userVote,
  aggregate,
  isVoting,
  locale,
  onToggleSave,
  onVote,
}: DupeAlternativeCardProps) {
  const isEn = locale === "en";
  const dupeTheme = getOlfactoryTheme(dupe.olfactory_family);
  const dupeConc = CONCENTRATION_LABELS[dupe.concentration_type] ?? CONCENTRATION_LABELS.unknown;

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
    <div className="glass-capsule glass-panel-hover rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <Link
          href={`/parfum/${dupe.perfume_id}`}
          className="glass-alcove flex h-24 w-20 shrink-0 items-center justify-center rounded-2xl p-1.5"
        >
          <BottleSilhouette family={dupe.olfactory_family} isOriental={true} size="sm" />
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
            <DupePricingBadge dupe={dupe} locale={locale} compact />
            <DupeCommunityBadge dupe={dupe} locale={locale} compact />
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
        (Math.abs(lonDelta ?? 0) >= 0.15 || Math.abs(silDelta ?? 0) >= 0.15) && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2">
            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-400">
              <TrendingUp className="h-3 w-3 text-amber-300" />
              vs {perfume.name} :
            </span>
            <DeltaBadge delta={lonDelta} label={isEn ? "Longevity" : "Tenue"} />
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
      {onVote && (
        <div className="border-t border-white/8 pt-2.5">
          <RecommendationFeedbackPills
            feedbackType="dupe"
            locale={locale}
            compact
            userVote={userVote}
            aggregate={aggregate}
            busy={isVoting}
            onVote={(vote, reasonTag) => onVote(dupe.perfume_id, vote, reasonTag)}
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
          onClick={() => onToggleSave(dupe)}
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
}
