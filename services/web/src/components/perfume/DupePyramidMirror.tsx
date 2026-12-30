"use client";

import React from "react";
import { Award, Minus, Plus, Sparkles, Triangle } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { AutoFidelityTier, DupeItem, PyramidTierDiff } from "@/lib/types";

interface AutoFidelityBadgeProps {
  tier?: AutoFidelityTier | null;
  curatedGrade?: DupeItem["curated_grade"];
  locale: AppLocale;
  compact?: boolean;
}

export function AutoFidelityBadge({
  tier,
  curatedGrade,
  locale,
  compact = false,
}: AutoFidelityBadgeProps) {
  const isEn = locale === "en";
  const pad = compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]";

  // Curated expert badge always takes priority when available
  if (curatedGrade === "exact_clone") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-amber-400/20 font-semibold text-amber-100 ${pad}`}
      >
        <Award className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
        {isEn ? "Faithful alternative" : "Alternative fidèle"}
      </span>
    );
  }
  if (curatedGrade === "close_twist") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/12 font-medium text-amber-200 ${pad}`}
      >
        <Sparkles className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
        {isEn ? "Close interpretation" : "Proche interprétation"}
      </span>
    );
  }
  if (curatedGrade === "inspired_by") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-sky-300/35 bg-sky-500/12 font-medium text-sky-200 ${pad}`}
      >
        <Sparkles className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
        {isEn ? "Inspired twist" : "Twist inspiré"}
      </span>
    );
  }

  // Automatic fidelity tier covering all 137,682 perfumes
  if (!tier) return null;
  if (tier === "very_close") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 font-semibold text-emerald-200 ${pad}`}
      >
        <Sparkles className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
        {isEn ? "Very close DNA" : "ADN très fidèle"}
      </span>
    );
  }
  if (tier === "close_interpretation") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/12 font-medium text-amber-200 ${pad}`}
      >
        <Sparkles className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
        {isEn ? "Close interpretation" : "Proche interprétation"}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] font-medium text-slate-300 ${pad}`}
    >
      {isEn ? "Creative twist" : "Twist créatif"}
    </span>
  );
}

interface DupePyramidMirrorProps {
  dupe: DupeItem;
  referenceName: string;
  locale: AppLocale;
  compact?: boolean;
}

function TierRow({
  label,
  tier,
  widthClass,
  isEn,
  compact,
}: {
  label: string;
  tier: PyramidTierDiff;
  widthClass: string;
  isEn: boolean;
  compact: boolean;
}) {
  const hasAny =
    tier.shared.length > 0 || tier.extra.length > 0 || tier.missing.length > 0;
  if (!hasAny && tier.match_pct === null) return null;

  const pct = tier.match_pct ?? 0;

  return (
    <div
      className={`mx-auto ${widthClass} rounded-2xl border border-amber-300/20 bg-white/[0.03] ${
        compact ? "px-3 py-2" : "px-4 py-2.5"
      } space-y-1.5`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-200/90">
          {label}
        </span>
        <div className="flex items-center gap-2 min-w-[96px]">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300"
              style={{ width: `${Math.max(6, Math.min(100, pct))}%` }}
            />
          </div>
          <span className="tabular-nums text-[11px] font-semibold text-white w-9 text-right">
            {tier.match_pct !== null ? `${pct}%` : "—"}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {tier.shared.slice(0, compact ? 4 : 5).map((note) => (
          <span
            key={`s-${note}`}
            className="rounded-full border border-amber-300/30 bg-amber-400/12 px-2 py-0.5 text-[10.5px] font-medium text-amber-100"
            title={isEn ? "Shared note" : "Note en commun"}
          >
            {note}
          </span>
        ))}
        {tier.extra.slice(0, compact ? 2 : 3).map((note) => (
          <span
            key={`e-${note}`}
            className="inline-flex items-center gap-0.5 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-medium text-emerald-200"
            title={
              isEn
                ? "Added nuance in this Oriental alternative"
                : "Nuance en plus dans cette alternative"
            }
          >
            <Plus className="h-2.5 w-2.5 shrink-0" />
            {note}
          </span>
        ))}
        {tier.missing.slice(0, compact ? 2 : 3).map((note) => (
          <span
            key={`m-${note}`}
            className="inline-flex items-center gap-0.5 rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[10.5px] text-slate-400 line-through decoration-slate-500/70"
            title={isEn ? "Only in the original" : "Présent uniquement dans l'original"}
          >
            <Minus className="h-2.5 w-2.5 shrink-0" />
            {note}
          </span>
        ))}
      </div>
    </div>
  );
}

export function DupePyramidMirror({
  dupe,
  referenceName,
  locale,
  compact = false,
}: DupePyramidMirrorProps) {
  const isEn = locale === "en";
  const pyr = dupe.pyramid_comparison;
  const hasTiered = Boolean(
    pyr &&
      pyr.has_tiered_comparison &&
      (pyr.top.shared.length + pyr.top.extra.length + pyr.top.missing.length > 0 ||
        pyr.heart.shared.length + pyr.heart.extra.length + pyr.heart.missing.length > 0 ||
        pyr.base.shared.length + pyr.base.extra.length + pyr.base.missing.length > 0)
  );

  const extraGlobal = dupe.extra_notes ?? [];
  const missingGlobal = dupe.missing_notes ?? [];

  if (!hasTiered && dupe.shared_notes.length === 0 && extraGlobal.length === 0 && missingGlobal.length === 0) {
    return null;
  }

  return (
    <div
      className={`rounded-2xl border border-amber-300/20 bg-white/[0.025] ${
        compact ? "p-3 space-y-2.5" : "p-4 space-y-3"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-amber-300/90">
          <Triangle className="h-3 w-3" />
          {isEn
            ? `Mirror Pyramid vs ${referenceName}`
            : `Pyramide Miroir face à ${referenceName}`}
        </span>
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-300" />
            {isEn ? "Shared" : "Commun"}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            {isEn ? "+ Added" : "+ En plus"}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-slate-500" />
            {isEn ? "− Original only" : "− Original seul"}
          </span>
        </div>
      </div>

      {hasTiered && pyr ? (
        <div className="space-y-2">
          <TierRow
            label={isEn ? "Top • Opening" : "Tête • Ouverture"}
            tier={pyr.top}
            widthClass="w-full sm:w-[82%]"
            isEn={isEn}
            compact={compact}
          />
          <TierRow
            label={isEn ? "Heart • Mid" : "Cœur • Évolution"}
            tier={pyr.heart}
            widthClass="w-full sm:w-[91%]"
            isEn={isEn}
            compact={compact}
          />
          <TierRow
            label={isEn ? "Base • Drydown" : "Fond • Sillage"}
            tier={pyr.base}
            widthClass="w-full"
            isEn={isEn}
            compact={compact}
          />
        </div>
      ) : (
        <div className="space-y-2">
          {dupe.shared_notes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-amber-200/80 mr-1">
                {isEn ? "Shared:" : "Commun :"}
              </span>
              {dupe.shared_notes.slice(0, 6).map((note) => (
                <span
                  key={note}
                  className="rounded-full border border-amber-300/25 bg-amber-400/10 px-2 py-0.5 text-[10.5px] text-amber-100"
                >
                  {note}
                </span>
              ))}
            </div>
          )}
          {extraGlobal.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-emerald-300/85 mr-1">
                {isEn ? "+ Added:" : "+ En plus :"}
              </span>
              {extraGlobal.slice(0, 4).map((note) => (
                <span
                  key={note}
                  className="inline-flex items-center gap-0.5 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2 py-0.5 text-[10.5px] text-emerald-200"
                >
                  <Plus className="h-2.5 w-2.5" />
                  {note}
                </span>
              ))}
            </div>
          )}
          {missingGlobal.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1">
                {isEn ? "− Original only:" : "− Absent :"}
              </span>
              {missingGlobal.slice(0, 4).map((note) => (
                <span
                  key={note}
                  className="inline-flex items-center gap-0.5 rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[10.5px] text-slate-400 line-through"
                >
                  <Minus className="h-2.5 w-2.5" />
                  {note}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
