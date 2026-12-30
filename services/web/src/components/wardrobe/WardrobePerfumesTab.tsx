"use client";

import React, { useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { Bookmark, Star, Trash2 } from "lucide-react";
import type { SavedPerfumeRow } from "@/lib/types";
import { getOlfactoryTheme } from "@/lib/olfactory";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";

const STATUS_LABELS: Record<SavedPerfumeRow["collection_status"], string> = {
  favorite: "Coup de cœur",
  owned: "Possédé",
  wishlist: "Wishlist",
  tested: "Testé",
};

interface WardrobePerfumesTabProps {
  perfumes: SavedPerfumeRow[];
  onRatePerfume: (rowId: number, rating: number) => void;
  onUpdateStatus: (rowId: number, status: SavedPerfumeRow["collection_status"]) => void;
  onDeletePerfume: (rowId: number) => void;
}

export function WardrobePerfumesTab({
  perfumes,
  onRatePerfume,
  onUpdateStatus,
  onDeletePerfume,
}: WardrobePerfumesTabProps) {
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filteredPerfumes = useMemo(() => {
    if (statusFilter === "all") return perfumes;
    return perfumes.filter((p) => p.collection_status === statusFilter);
  }, [perfumes, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "favorite", "owned", "wishlist", "tested"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              statusFilter === st
                ? "border border-amber-300/45 bg-amber-400/20 text-amber-100"
                : "border border-white/12 bg-white/[0.04] text-slate-300 hover:text-white"
            }`}
          >
            {st === "all" ? "Tous" : STATUS_LABELS[st]}
          </button>
        ))}
      </div>

      {filteredPerfumes.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPerfumes.map((row) => {
            const pTheme = getOlfactoryTheme(row.olfactory_family);
            return (
              <GlassCard
                key={row.id}
                padding="md"
                hoverable
                className="flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <Link href={`/parfum/${row.perfume_id}`} className="shrink-0">
                    <BottleSilhouette family={row.olfactory_family} size="sm" />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1">
                    <span
                      className="inline-block rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{
                        backgroundColor: pTheme.badgeBg,
                        border: `1px solid ${pTheme.badgeBorder}`,
                        color: pTheme.badgeText,
                      }}
                    >
                      {pTheme.labelFr}
                    </span>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300/85 truncate">
                      {row.brand_name}
                    </p>
                    <Link
                      href={`/parfum/${row.perfume_id}`}
                      className="block text-base font-semibold text-white hover:text-amber-200 transition-colors truncate"
                    >
                      {row.perfume_name}
                    </Link>

                    {/* Personal 1-5 Star Rating */}
                    <div className="flex items-center gap-1 pt-1" aria-label="Ma note personnelle">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const filled = (row.personal_rating ?? 0) >= star;
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() => onRatePerfume(row.id, star)}
                            aria-label={`Noter ${star} sur 5`}
                            className="cursor-pointer transition-transform hover:scale-110"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                filled ? "fill-amber-400 text-amber-300" : "text-slate-600"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <select
                    aria-label={`Statut pour ${row.perfume_name}`}
                    value={row.collection_status}
                    onChange={(e) =>
                      onUpdateStatus(
                        row.id,
                        e.target.value as SavedPerfumeRow["collection_status"]
                      )
                    }
                    className="glass-input rounded-full px-3 py-1 text-xs cursor-pointer"
                  >
                    {Object.entries(STATUS_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k} className="bg-[#0d101b] text-white">
                        {lbl}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => onDeletePerfume(row.id)}
                    aria-label={`Supprimer ${row.perfume_name}`}
                    className="rounded-full p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </GlassCard>
            );
          })}
        </div>
      ) : (
        <GlassCard padding="lg" className="text-center space-y-3">
          <Bookmark className="h-7 w-7 text-amber-300 mx-auto" />
          <h2 className="text-lg font-semibold text-white">Votre collection est vide</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Parcourez les 140 237 fragrances du catalogue et ajoutez vos coups de cœur, flacons
            possédés ou envies.
          </p>
          <Link
            href="/explorer"
            className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-amber-400/20 px-5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 transition-colors"
          >
            Explorer le catalogue →
          </Link>
        </GlassCard>
      )}
    </div>
  );
}
