"use client";

import React from "react";
import { CheckCircle2, Loader2, ThumbsDown, ThumbsUp } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type {
  FeedbackAggregateCount,
  FeedbackReasonTag,
  FeedbackType,
  UserFeedbackVote,
} from "@/lib/types";

interface RecommendationFeedbackPillsProps {
  feedbackType: FeedbackType;
  locale: AppLocale;
  userVote: UserFeedbackVote | null;
  aggregate?: FeedbackAggregateCount | null;
  busy?: boolean;
  compact?: boolean;
  onVote: (vote: 1 | -1 | null, reasonTag?: FeedbackReasonTag | null) => void;
}

const DUPE_POSITIVE_TAGS: { tag: FeedbackReasonTag; fr: string; en: string }[] = [
  { tag: "exact_match", fr: "ADN fidèle", en: "Spot-on DNA" },
  { tag: "better_longevity", fr: "Meilleure tenue", en: "Better longevity" },
  { tag: "sweeter_twist", fr: "Twist plus doux", en: "Sweeter twist" },
];

const DUPE_NEGATIVE_TAGS: { tag: FeedbackReasonTag; fr: string; en: string }[] = [
  { tag: "different_opening", fr: "Ouverture différente", en: "Different opening" },
  { tag: "too_different", fr: "Trop éloigné", en: "Too different" },
];

const LAYERING_POSITIVE_TAGS: { tag: FeedbackReasonTag; fr: string; en: string }[] = [
  { tag: "great_synergy", fr: "Super synergie", en: "Great synergy" },
  { tag: "better_longevity", fr: "Booste la tenue", en: "Boosts longevity" },
];

const LAYERING_NEGATIVE_TAGS: { tag: FeedbackReasonTag; fr: string; en: string }[] = [
  { tag: "too_heavy", fr: "Trop lourd", en: "Too heavy" },
  { tag: "too_different", fr: "Notes en conflit", en: "Clashing notes" },
];

export function RecommendationFeedbackPills({
  feedbackType,
  locale,
  userVote,
  aggregate,
  busy = false,
  compact = false,
  onVote,
}: RecommendationFeedbackPillsProps) {
  const isEn = locale === "en";
  const upVotes = aggregate?.up_votes ?? 0;
  const downVotes = aggregate?.down_votes ?? 0;
  const totalVotes = upVotes + downVotes;
  const approvalPct = totalVotes > 0 ? Math.round((upVotes / totalVotes) * 100) : null;
  const hasConsensus = totalVotes >= 3 && (approvalPct ?? 0) >= 70;

  const isUp = userVote?.vote === 1;
  const isDown = userVote?.vote === -1;

  const upLabel =
    feedbackType === "dupe"
      ? isEn
        ? "Close match"
        : "Fidèle"
      : isEn
        ? "Works great"
        : "Harmonieux";

  const downLabel =
    feedbackType === "dupe"
      ? isEn
        ? "Different"
        : "Différent"
      : isEn
        ? "Clashes"
        : "Déséquilibré";

  const activeTags =
    userVote?.vote === 1
      ? feedbackType === "dupe"
        ? DUPE_POSITIVE_TAGS
        : LAYERING_POSITIVE_TAGS
      : userVote?.vote === -1
        ? feedbackType === "dupe"
          ? DUPE_NEGATIVE_TAGS
          : LAYERING_NEGATIVE_TAGS
        : [];

  const btnPad = compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10.5px] uppercase tracking-wider text-slate-400">
          {isEn ? "Tested it?" : "Déjà testé ?"}
        </span>

        <button
          type="button"
          disabled={busy}
          aria-pressed={isUp}
          onClick={() => onVote(isUp ? null : 1, null)}
          className={`tabular-nums inline-flex items-center gap-1.5 rounded-full border font-medium transition-all cursor-pointer disabled:opacity-50 ${btnPad} ${
            isUp
              ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100"
              : "border-white/14 bg-white/[0.04] text-slate-200 hover:border-emerald-400/40 hover:text-emerald-200"
          }`}
        >
          {busy ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <ThumbsUp className="h-3 w-3" />
          )}
          <span>{upLabel}</span>
          {upVotes > 0 && <span className="opacity-85">({upVotes})</span>}
        </button>

        <button
          type="button"
          disabled={busy}
          aria-pressed={isDown}
          onClick={() => onVote(isDown ? null : -1, null)}
          className={`tabular-nums inline-flex items-center gap-1.5 rounded-full border font-medium transition-all cursor-pointer disabled:opacity-50 ${btnPad} ${
            isDown
              ? "border-rose-400/50 bg-rose-500/20 text-rose-100"
              : "border-white/14 bg-white/[0.04] text-slate-300 hover:border-rose-400/40 hover:text-rose-200"
          }`}
        >
          <ThumbsDown className="h-3 w-3" />
          <span>{downLabel}</span>
          {downVotes > 0 && <span className="opacity-85">({downVotes})</span>}
        </button>

        {hasConsensus && approvalPct !== null && (
          <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-200">
            <CheckCircle2 className="h-3 w-3" />
            {isEn
              ? `Mir'at Oud consensus • ${approvalPct}%`
              : `Avis Mir'at Oud • ${approvalPct} %`}
          </span>
        )}
      </div>

      {/* Optional 1-click olfactory nuance tag once the user voted */}
      {userVote && activeTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-slate-400">
            {isEn ? "Refine (optional):" : "Préciser (optionnel) :"}
          </span>
          {activeTags.map((item) => {
            const selected = userVote.reason_tag === item.tag;
            return (
              <button
                key={item.tag}
                type="button"
                disabled={busy}
                aria-pressed={selected}
                onClick={() => onVote(userVote.vote, selected ? null : item.tag)}
                className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                  selected
                    ? "border-amber-300/50 bg-amber-400/20 text-amber-100"
                    : "border-white/12 bg-white/[0.03] text-slate-300 hover:border-amber-300/35 hover:text-amber-100"
                }`}
              >
                {isEn ? item.en : item.fr}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
