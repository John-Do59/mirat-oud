"use client";

import React, { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowRight, GitCompareArrows, Loader2, Search } from "lucide-react";
import type { DupeItem, PerfumeSummary } from "@/lib/types";
import { CONCENTRATION_LABELS } from "@/lib/olfactory";
import { searchPerfumes } from "@/lib/api";
import { GlassCard } from "@/components/glass/GlassCard";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";
import { PerfumeSuggestionsDropdown } from "@/components/glass/PerfumeSuggestionsDropdown";

interface FormulaReferenceLookupProps {
  selectedRef: PerfumeSummary | null;
  refDupes: DupeItem[];
  loadingRef: boolean;
  onSelectReference: (item: PerfumeSummary) => void;
  onClearReference: () => void;
}

export function FormulaReferenceLookup({
  selectedRef,
  refDupes,
  loadingRef,
  onSelectReference,
  onClearReference,
}: FormulaReferenceLookupProps) {
  const [refQuery, setRefQuery] = useState("");
  const [refSuggestions, setRefSuggestions] = useState<PerfumeSummary[]>([]);
  const [refSearching, setRefSearching] = useState(false);
  const [refOpen, setRefOpen] = useState(false);
  const [refActiveIdx, setRefActiveIdx] = useState(-1);

  useEffect(() => {
    const trimmed = refQuery.trim();
    if (trimmed.length < 2 || selectedRef) {
      setRefSuggestions([]);
      setRefActiveIdx(-1);
      return;
    }
    const timer = setTimeout(async () => {
      setRefSearching(true);
      try {
        const res = await searchPerfumes({ q: trimmed, limit: 6 });
        setRefSuggestions(res.items);
        setRefActiveIdx(res.items.length > 0 ? 0 : -1);
      } catch {
        setRefSuggestions([]);
      } finally {
        setRefSearching(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [refQuery, selectedRef]);

  function handlePick(item: PerfumeSummary) {
    setRefQuery(`${item.name} — ${item.brand}`);
    setRefSuggestions([]);
    setRefOpen(false);
    onSelectReference(item);
  }

  return (
    <GlassCard padding="md" className="relative z-30 space-y-4 overflow-visible">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
            <GitCompareArrows className="h-3.5 w-3.5" />
            Recherche Rapide • Parfum Européen, Niche ou Oriental
          </span>
          <h2 className="font-display text-2xl font-medium text-white">
            Trouver une Alternative Orientale ou charger une référence existante
          </h2>
        </div>
        {selectedRef && (
          <button
            type="button"
            onClick={() => {
              setRefQuery("");
              onClearReference();
            }}
            className="text-xs text-slate-400 hover:text-amber-200 cursor-pointer"
          >
            Effacer la référence
          </button>
        )}
      </div>

      <div className="relative z-30">
        <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-300/80" />
        <input
          type="search"
          role="combobox"
          aria-expanded={refOpen && refQuery.trim().length >= 2}
          aria-autocomplete="list"
          value={refQuery}
          onFocus={() => setRefOpen(true)}
          onBlur={() => setTimeout(() => setRefOpen(false), 200)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setRefOpen(false);
            } else if (e.key === "ArrowDown" && refSuggestions.length > 0) {
              e.preventDefault();
              setRefActiveIdx((prev) => (prev + 1) % refSuggestions.length);
            } else if (e.key === "ArrowUp" && refSuggestions.length > 0) {
              e.preventDefault();
              setRefActiveIdx((prev) => (prev <= 0 ? refSuggestions.length - 1 : prev - 1));
            } else if (e.key === "Enter" && refActiveIdx >= 0 && refSuggestions[refActiveIdx]) {
              e.preventDefault();
              handlePick(refSuggestions[refActiveIdx]);
            }
          }}
          onChange={(e) => {
            setRefQuery(e.target.value);
            setRefOpen(true);
            if (selectedRef) onClearReference();
          }}
          placeholder="Tapez un parfum (ex. La Nuit de l'Homme Yves Saint Laurent, Bleu de Chanel, Aventus…)"
          className="glass-input w-full rounded-2xl pl-11 pr-4 py-3 text-sm placeholder:text-slate-400"
        />

        {refOpen && !selectedRef && refQuery.trim().length >= 2 && (
          <PerfumeSuggestionsDropdown
            items={refSuggestions}
            loading={refSearching}
            loadingLabel="Recherche dans les 140 237 fragrances…"
            emptyMessage={`Aucune référence trouvée pour « ${refQuery.trim()} ». Essayez un nom ou une maison.`}
            mode="select"
            actionLabel="Charger & Estimer"
            activeIndex={refActiveIdx}
            onActiveIndexChange={setRefActiveIdx}
            onSelect={handlePick}
          />
        )}
      </div>

      {loadingRef && (
        <div className="flex items-center gap-2 text-xs text-amber-200">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Chargement de la pyramide et recherche des alternatives orientales…
        </div>
      )}

      {selectedRef && !loadingRef && (
        <div className="space-y-3 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-300">
              Pyramide de <strong className="text-white">{selectedRef.name}</strong> (
              {selectedRef.brand}) chargée dans le Studio — meilleures alternatives orientales :
            </p>
            <Link
              href={`/parfum/${selectedRef.perfume_id}#dupes-orientaux`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-200 hover:text-amber-100"
            >
              Voir toutes les alternatives &amp; filtrer par Extrait/EDP
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {refDupes.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {refDupes.map((d) => (
                <Link
                  key={d.perfume_id}
                  href={`/parfum/${d.perfume_id}`}
                  className="glass-capsule rounded-2xl p-3 flex items-center justify-between gap-2.5 hover:border-amber-300/45 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-amber-300/85 truncate">
                      {d.brand}
                    </p>
                    <p className="font-display text-lg font-medium text-white truncate">{d.name}</p>
                    <p className="text-[10px] text-slate-400">
                      {CONCENTRATION_LABELS[d.concentration_type]?.short || "EDP"}
                    </p>
                  </div>
                  <DupeMatchRing similarityScore={d.similarity_score} size={54} />
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </GlassCard>
  );
}
