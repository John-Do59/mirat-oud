"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { PerfumeSummary } from "@/lib/types";
import { OLFACTORY_THEMES, getFamilyLabel } from "@/lib/olfactory";

export interface PerfumeSuggestionsDropdownProps {
  items: PerfumeSummary[];
  loading?: boolean;
  loadingLabel?: string;
  emptyMessage?: string;
  /** "link" opens /parfum/[id] + Alternatives shortcut; "select" calls onSelect(item). */
  mode?: "link" | "select";
  actionLabel?: string;
  activeIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  onSelect?: (item: PerfumeSummary) => void;
}

export function PerfumeSuggestionsDropdown({
  items,
  loading = false,
  loadingLabel,
  emptyMessage,
  mode = "link",
  actionLabel,
  activeIndex = -1,
  onActiveIndexChange,
  onSelect,
}: PerfumeSuggestionsDropdownProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("common");
  const resolvedLoadingLabel = loadingLabel ?? t("searching");
  const resolvedActionLabel =
    actionLabel ?? (locale === "en" ? "Load & Estimate" : "Charger & Estimer");

  return (
    <div
      role="listbox"
      aria-label={t("suggestionsAria")}
      className="glass-dropdown absolute left-0 right-0 top-full z-50 mt-2 max-h-[420px] overflow-y-auto rounded-2xl p-2"
    >
      {loading && items.length === 0 ? (
        <p className="flex items-center gap-2 px-4 py-3 text-xs text-slate-300">
          <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-amber-300" />
          {resolvedLoadingLabel}
        </p>
      ) : items.length === 0 && emptyMessage ? (
        <p className="px-4 py-3 text-xs text-slate-400">{emptyMessage}</p>
      ) : (
        <ul className="divide-y divide-white/[0.07]">
          {items.map((item, idx) => {
            const famTheme = OLFACTORY_THEMES[item.olfactory_family];
            const isHighlighted = idx === activeIndex;

            return (
              <li
                key={item.perfume_id}
                role="option"
                aria-selected={isHighlighted}
                onMouseEnter={onActiveIndexChange ? () => onActiveIndexChange(idx) : undefined}
                className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 transition-colors ${
                  isHighlighted ? "bg-amber-400/15" : "hover:bg-white/[0.07]"
                }`}
              >
                {mode === "select" ? (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelect?.(item);
                    }}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <p className="font-display text-lg font-medium text-white truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {item.brand} {item.year ? `• ${item.year}` : ""}
                    </p>
                  </button>
                ) : (
                  <Link
                    href={`/parfum/${item.perfume_id}`}
                    onClick={() => onSelect?.(item)}
                    className="min-w-0 flex-1"
                  >
                    <p className="font-display text-lg font-medium text-white truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {item.brand} {item.year ? `• ${item.year}` : ""}
                    </p>
                  </Link>
                )}

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="hidden sm:inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium"
                    style={{
                      backgroundColor: famTheme.badgeBg,
                      border: `1px solid ${famTheme.badgeBorder}`,
                      color: famTheme.badgeText,
                    }}
                  >
                    {getFamilyLabel(famTheme, locale)}
                  </span>

                  {mode === "select" ? (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onSelect?.(item);
                      }}
                      className="rounded-full border border-amber-300/45 bg-amber-400/20 px-3 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-400/30 transition-colors cursor-pointer"
                    >
                      {resolvedActionLabel}
                    </button>
                  ) : (
                    <Link
                      href={`/parfum/${item.perfume_id}#dupes-orientaux`}
                      onClick={() => onSelect?.(item)}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-400/25 transition-colors"
                    >
                      {t("alternatives")}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
