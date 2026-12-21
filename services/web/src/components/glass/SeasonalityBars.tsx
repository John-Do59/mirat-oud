import React from "react";
import { Moon, Sun } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import { getSeasonLabel } from "@/lib/olfactory";

export interface SeasonalityBarsProps {
  winterPct: number;
  springPct: number;
  summerPct: number;
  autumnPct: number;
  dayPct: number;
  nightPct: number;
  compact?: boolean;
  showDayNightBar?: boolean;
  locale?: AppLocale;
}

const SEASON_META = [
  { key: "winter", gradient: "from-sky-400 to-indigo-400" },
  { key: "spring", gradient: "from-emerald-400 to-teal-300" },
  { key: "summer", gradient: "from-amber-300 to-yellow-200" },
  { key: "autumn", gradient: "from-orange-500 to-amber-400" },
] as const;

export function SeasonalityBars({
  winterPct,
  springPct,
  summerPct,
  autumnPct,
  dayPct,
  nightPct,
  compact = false,
  showDayNightBar = true,
  locale = "fr",
}: SeasonalityBarsProps) {
  const values: Record<(typeof SEASON_META)[number]["key"], number> = {
    winter: winterPct,
    spring: springPct,
    summer: summerPct,
    autumn: autumnPct,
  };

  return (
    <div className={compact ? "space-y-3 tabular-nums" : "space-y-4 tabular-nums"}>
      <div className={compact ? "space-y-1.5" : "space-y-2.5 pt-1"}>
        {SEASON_META.map((s) => {
          const pct = Math.max(0, Math.min(100, values[s.key]));
          const widthPct = pct > 0 ? Math.max(4, pct) : 0;
          return (
            <div
              key={s.key}
              className={`flex items-center ${compact ? "gap-2 text-[11px]" : "gap-3 text-xs"}`}
            >
              <span className={compact ? "w-16 text-slate-300" : "w-20 text-slate-300"}>
                {getSeasonLabel(s.key, locale)}
              </span>
              <div
                className={`${
                  compact ? "h-1.5 bg-white/10" : "h-2 bg-white/[0.08]"
                } flex-1 overflow-hidden rounded-full`}
              >
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${s.gradient}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
              <span
                className={`w-9 text-right ${
                  compact ? "font-mono text-slate-300" : "text-[11px] text-slate-400"
                }`}
              >
                {Math.round(pct)}%
              </span>
            </div>
          );
        })}
      </div>

      <div
        className={`border-t border-white/10 ${
          compact ? "pt-2" : "space-y-1.5 pt-3"
        }`}
      >
        <div
          className={`flex items-center justify-between text-slate-300 ${
            compact ? "text-[11px]" : "text-xs"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sun aria-hidden="true" className="h-3.5 w-3.5 text-amber-300" />
            {locale === "en" ? "Day" : "Jour"} {Math.round(dayPct)}%
          </span>
          <span className="inline-flex items-center gap-1.5">
            {compact && <Moon aria-hidden="true" className="h-3.5 w-3.5 text-indigo-300" />}
            {locale === "en" ? "Night" : "Nuit"} {Math.round(nightPct)}%
            {!compact && <Moon aria-hidden="true" className="h-3.5 w-3.5 text-indigo-300" />}
          </span>
        </div>

        {showDayNightBar && (
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="bg-gradient-to-r from-amber-300 to-amber-500"
              style={{ width: `${Math.max(5, Math.min(95, dayPct))}%` }}
            />
            <div
              className="bg-gradient-to-r from-indigo-500 to-violet-400"
              style={{ width: `${Math.max(5, Math.min(95, nightPct))}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
