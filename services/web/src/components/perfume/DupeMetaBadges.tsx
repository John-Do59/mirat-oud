"use client";

import React from "react";
import { CheckCircle2 } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { DupeItem } from "@/lib/types";

export function DeltaBadge({ delta, label }: { delta: number | null; label: string }) {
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

export function DupePricingBadge({
  dupe,
  locale,
  compact = false,
}: {
  dupe: DupeItem;
  locale: AppLocale;
  compact?: boolean;
}) {
  const isEn = locale === "en";
  const pad = compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]";

  if (
    dupe.pricing_comparison &&
    dupe.pricing_comparison.estimated_savings_eur !== null &&
    dupe.pricing_comparison.estimated_savings_eur > 5
  ) {
    const savings = Math.round(dupe.pricing_comparison.estimated_savings_eur);
    const ratio = dupe.pricing_comparison.price_ratio;
    return (
      <span
        className={`tabular-nums inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/15 font-semibold text-emerald-200 ${pad}`}
      >
        {compact
          ? isEn
            ? `~€${savings} saved`
            : `~${savings} € d'économie`
          : isEn
            ? `Est. savings: ~€${savings}`
            : `Économie estimée : ~${savings} €`}
        {!compact && ratio && ratio >= 1.2
          ? isEn
            ? ` (${ratio.toFixed(1)}× less)`
            : ` (${ratio.toFixed(1).replace(".", ",")}× moins cher)`
          : ""}
      </span>
    );
  }

  if (
    !dupe.pricing_comparison &&
    dupe.price_per_100ml_eur !== null &&
    dupe.price_per_100ml_eur !== undefined
  ) {
    return (
      <span
        className={`tabular-nums rounded-full border border-white/15 bg-white/[0.06] font-medium text-slate-200 ${pad}`}
      >
        ~{Math.round(dupe.price_per_100ml_eur)} € / 100 ml
      </span>
    );
  }

  return null;
}

export function DupeCommunityBadge({
  dupe,
  locale,
  compact = false,
}: {
  dupe: DupeItem;
  locale: AppLocale;
  compact?: boolean;
}) {
  if (!dupe.community_validated) return null;
  const isEn = locale === "en";
  const pad = compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/15 font-semibold text-emerald-200 ${pad}`}
    >
      <CheckCircle2 className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {compact ? (
        isEn ? (
          `Validated (${dupe.community_up_votes})`
        ) : (
          `Validé (${dupe.community_up_votes})`
        )
      ) : (
        <>
          {isEn
            ? `Community validated (${dupe.community_up_votes} votes`
            : `Validé communauté (${dupe.community_up_votes} avis`}
          {dupe.community_approval_ratio
            ? ` • ${Math.round(dupe.community_approval_ratio * 100)}%`
            : ""}
          )
        </>
      )}
    </span>
  );
}
