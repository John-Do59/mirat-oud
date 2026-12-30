"use client";

import React from "react";
import { Droplets, Loader2, Sparkles } from "lucide-react";
import type { LayeringPartnerItem } from "@/lib/types";
import { CONCENTRATION_LABELS } from "@/lib/olfactory";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";

interface LayeringPartnerSuggestionsProps {
  basePerfumeName: string;
  partners: LayeringPartnerItem[];
  loading: boolean;
  preferAttar: boolean;
  onTogglePreferAttar: () => void;
  onSelectPartner: (partner: LayeringPartnerItem) => void;
}

export function LayeringPartnerSuggestions({
  basePerfumeName,
  partners,
  loading,
  preferAttar,
  onTogglePreferAttar,
  onSelectPartner,
}: LayeringPartnerSuggestionsProps) {
  return (
    <div className="border-t border-white/10 pt-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-300" />
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-200">
            Partenaires Orientaux suggérés pour {basePerfumeName}
          </span>
        </div>
        <button
          type="button"
          onClick={onTogglePreferAttar}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
            preferAttar
              ? "border-amber-300/45 bg-amber-400/18 text-amber-100"
              : "border-white/14 bg-white/[0.04] text-slate-300 hover:border-amber-300/35"
          }`}
        >
          <Droplets className="h-3.5 w-3.5" />
          Prioriser Attars / Huiles &amp; Extraits
        </button>
      </div>

      {loading ? (
        <p className="flex items-center gap-2 text-xs text-slate-400 py-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
          Analyse des 7 561 créations orientales compatibles…
        </p>
      ) : partners.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {partners.map((partner) => (
            <button
              key={partner.perfume_id}
              type="button"
              onClick={() => onSelectPartner(partner)}
              className="glass-capsule rounded-2xl p-3.5 text-left flex flex-col justify-between gap-2.5 hover:border-amber-300/45 transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300/90 truncate">
                    {partner.brand}
                  </p>
                  <p className="font-display text-lg font-semibold text-white truncate">
                    {partner.name}
                  </p>
                  <span className="inline-block mt-0.5 rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-300">
                    {partner.recommended_role === "base" ? "Conseillé en Base" : "Conseillé en Top"}
                    {partner.concentration_type !== "unknown"
                      ? ` • ${CONCENTRATION_LABELS[partner.concentration_type]?.short || ""}`
                      : ""}
                  </span>
                </div>
                <DupeMatchRing similarityScore={partner.harmony_score / 100} size={50} />
              </div>
              {partner.top_synergy_fr && (
                <p className="text-[11px] text-emerald-200 truncate">
                  Synergie : {partner.top_synergy_fr}
                </p>
              )}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
