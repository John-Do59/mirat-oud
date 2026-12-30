"use client";

import React, { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import type { PerfumeSummary } from "@/lib/types";
import { searchPerfumes } from "@/lib/api";
import { CONCENTRATION_LABELS, getOlfactoryTheme } from "@/lib/olfactory";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { PerfumeSuggestionsDropdown } from "@/components/glass/PerfumeSuggestionsDropdown";

interface PerfumeLayerPickerProps {
  id: string;
  badge: string;
  title: string;
  placeholder: string;
  selected: PerfumeSummary | null;
  onSelect: (p: PerfumeSummary) => void;
  onClear: () => void;
}

export function PerfumeLayerPicker({
  id,
  badge,
  title,
  placeholder,
  selected,
  onSelect,
  onClear,
}: PerfumeLayerPickerProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<PerfumeSummary[]>([]);
  const [activeIdx, setActiveIdx] = useState(-1);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setItems([]);
      setActiveIdx(-1);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchPerfumes({ q: trimmed, limit: 6 });
        setItems(res.items);
        setActiveIdx(res.items.length > 0 ? 0 : -1);
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  const theme = selected ? getOlfactoryTheme(selected.olfactory_family) : null;
  const conc = selected ? CONCENTRATION_LABELS[selected.concentration_type] : null;

  return (
    <div className="glass-capsule rounded-2xl p-4 space-y-3 relative">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
            {badge}
          </span>
          <h3 className="font-display text-xl font-medium text-white">{title}</h3>
        </div>
        {selected && (
          <button
            type="button"
            onClick={() => {
              onClear();
              setQuery("");
            }}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] text-slate-300 hover:border-rose-400/45 hover:text-rose-200 transition-colors cursor-pointer"
          >
            <X className="h-3 w-3" /> Changer
          </button>
        )}
      </div>

      {selected && theme ? (
        <div className="flex items-center gap-3.5 rounded-2xl border border-amber-300/25 bg-white/[0.04] p-3">
          <div className="glass-alcove flex h-20 w-16 shrink-0 items-center justify-center rounded-xl p-1.5">
            <BottleSilhouette
              family={selected.olfactory_family}
              isOriental={selected.is_oriental_house}
              size="sm"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300/90 truncate">
              {selected.brand}
            </p>
            <p className="font-display text-xl font-semibold text-white truncate">
              {selected.name}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: theme.badgeBg,
                  border: `1px solid ${theme.badgeBorder}`,
                  color: theme.badgeText,
                }}
              >
                {theme.labelFr}
              </span>
              {conc && selected.concentration_type !== "unknown" && (
                <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-200">
                  {conc.short}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="relative z-30">
          <label htmlFor={id} className="sr-only">
            {title}
          </label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-300/80" />
          <input
            id={id}
            type="search"
            role="combobox"
            aria-expanded={open && query.trim().length >= 2}
            aria-autocomplete="list"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 180)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              else if (e.key === "ArrowDown" && items.length > 0) {
                e.preventDefault();
                setActiveIdx((prev) => (prev + 1) % items.length);
              } else if (e.key === "ArrowUp" && items.length > 0) {
                e.preventDefault();
                setActiveIdx((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
              } else if (e.key === "Enter" && activeIdx >= 0 && items[activeIdx]) {
                e.preventDefault();
                onSelect(items[activeIdx]);
                setOpen(false);
                setQuery("");
              }
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder={placeholder}
            className="glass-input w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm placeholder:text-slate-400"
          />

          {open && query.trim().length >= 2 && (
            <PerfumeSuggestionsDropdown
              items={items}
              loading={loading}
              loadingLabel="Recherche dans les 140 237 fragrances…"
              emptyMessage={`Aucun parfum trouvé pour « ${query.trim()} ».`}
              mode="select"
              actionLabel="Choisir"
              activeIndex={activeIdx}
              onActiveIndexChange={setActiveIdx}
              onSelect={(item) => {
                onSelect(item);
                setOpen(false);
                setQuery("");
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
