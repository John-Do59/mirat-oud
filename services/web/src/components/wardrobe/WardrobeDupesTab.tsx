"use client";

import React from "react";
import { Link } from "@/i18n/navigation";
import { GitCompareArrows, Trash2 } from "lucide-react";
import type { SavedDupeRow } from "@/lib/types";
import { GlassCard } from "@/components/glass/GlassCard";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";

interface WardrobeDupesTabProps {
  dupes: SavedDupeRow[];
  onDeleteDupe: (rowId: number) => void;
}

export function WardrobeDupesTab({ dupes, onDeleteDupe }: WardrobeDupesTabProps) {
  return (
    <div className="space-y-4">
      {dupes.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {dupes.map((pair) => (
            <GlassCard key={pair.id} padding="md" hoverable className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">
                      Parfum de référence
                    </span>
                    <Link
                      href={`/parfum/${pair.reference_perfume_id}`}
                      className="block text-sm font-semibold text-white hover:text-amber-200 truncate"
                    >
                      {pair.reference_perfume_name}{" "}
                      <span className="text-slate-400 font-normal">• {pair.reference_brand}</span>
                    </Link>
                  </div>

                  <div className="border-l-2 border-amber-400/50 pl-3">
                    <span className="text-[10px] uppercase tracking-wider text-amber-300">
                      Alternative Orientale
                    </span>
                    <Link
                      href={`/parfum/${pair.dupe_perfume_id}`}
                      className="block text-base font-semibold text-amber-100 hover:text-amber-200 truncate"
                    >
                      {pair.dupe_perfume_name}
                    </Link>
                    <p className="text-xs text-slate-400">{pair.dupe_brand}</p>
                  </div>
                </div>

                {pair.similarity_score !== null && (
                  <DupeMatchRing similarityScore={pair.similarity_score} size={62} />
                )}
              </div>

              {pair.shared_notes && pair.shared_notes.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {pair.shared_notes.slice(0, 6).map((note) => (
                    <span
                      key={note}
                      className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-slate-200"
                    >
                      {note}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-white/10 pt-3">
                <Link
                  href={`/parfum/${pair.dupe_perfume_id}`}
                  className="text-xs font-medium text-amber-200 hover:text-amber-100"
                >
                  Voir l&apos;alternative →
                </Link>
                <button
                  type="button"
                  onClick={() => onDeleteDupe(pair.id)}
                  aria-label={`Supprimer la comparaison ${pair.dupe_perfume_name}`}
                  className="rounded-full p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      ) : (
        <GlassCard padding="lg" className="text-center space-y-3">
          <GitCompareArrows className="h-7 w-7 text-amber-300 mx-auto" />
          <h2 className="text-lg font-semibold text-white">Aucune comparaison sauvegardée</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Ouvrez n&apos;importe quelle fiche parfum et cliquez sur « Sauvegarder ce duel » pour
            constituer votre liste d&apos;alternatives orientales.
          </p>
          <Link
            href="/explorer"
            className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-amber-400/20 px-5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 transition-colors"
          >
            Explorer les Alternatives Orientales →
          </Link>
        </GlassCard>
      )}
    </div>
  );
}
