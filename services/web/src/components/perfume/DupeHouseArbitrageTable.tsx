"use client";

import React from "react";
import { Link } from "@/i18n/navigation";
import { Clock, Crown, Gem, Star, Wind } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { DupeItem, PerfumeDetail } from "@/lib/types";
import { getConcentrationLabel } from "@/lib/olfactory";
import { AutoFidelityBadge } from "@/components/perfume/DupePyramidMirror";

interface DupeHouseArbitrageTableProps {
  perfume: PerfumeDetail;
  dupes: DupeItem[];
  locale: AppLocale;
}

export function DupeHouseArbitrageTable({
  perfume,
  dupes,
  locale,
}: DupeHouseArbitrageTableProps) {
  const isEn = locale === "en";
  if (dupes.length === 0) return null;

  // Compute dynamic winners strictly on populated signals (zero empty columns!)
  const bestMatchId = dupes.reduce((best, cur) =>
    cur.similarity_score > best.similarity_score ? cur : best
  ).perfume_id;

  const withLon = dupes.filter((d) => d.longevity_score !== null);
  const bestLonId =
    withLon.length >= 2
      ? withLon.reduce((best, cur) =>
          (cur.longevity_score ?? 0) > (best.longevity_score ?? 0) ? cur : best
        ).perfume_id
      : null;

  const withRating = dupes.filter((d) => d.rating_score !== null);
  const bestRatingId =
    withRating.length >= 2
      ? withRating.reduce((best, cur) =>
          (cur.rating_score ?? 0) > (best.rating_score ?? 0) ? cur : best
        ).perfume_id
      : null;

  // Conditional price column: ONLY displayed if >= 2 alternatives have a verified price
  const withPrice = dupes.filter(
    (d) => d.price_per_100ml_eur !== null && d.price_per_100ml_eur !== undefined
  );
  const showPriceColumn = withPrice.length >= 2;
  const bestPriceId = showPriceColumn
    ? withPrice.reduce((best, cur) =>
        (cur.price_per_100ml_eur ?? 9999) < (best.price_per_100ml_eur ?? 9999) ? cur : best
      ).perfume_id
    : null;

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby="dupe-comparison-table-caption"
      className="mirat-table-wrapper"
    >
      <table className="mirat-table">
        <caption id="dupe-comparison-table-caption" className="sr-only">
          {isEn
            ? `Side-by-side Oriental alternatives comparison for ${perfume.name}`
            : `Comparatif côte à côte des alternatives orientales pour ${perfume.name}`}
        </caption>
        <thead>
          <tr>
            <th scope="col">{isEn ? "House & Creation" : "Maison & Création"}</th>
            <th scope="col">{isEn ? "Fidelity & Drydown" : "Fidélité & Fond"}</th>
            <th scope="col">{isEn ? "Longevity vs Ref." : "Tenue vs Original"}</th>
            <th scope="col">{isEn ? "Sillage vs Ref." : "Sillage vs Original"}</th>
            <th scope="col">{isEn ? "Rating" : "Note"}</th>
            {showPriceColumn && <th scope="col">{isEn ? "Verified Price" : "Prix vérifié"}</th>}
          </tr>
        </thead>
        <tbody>
          {dupes.map((dupe, idx) => {
            const pct = Math.round(dupe.similarity_score * 100);
            const basePct = dupe.pyramid_comparison?.base?.match_pct ?? null;
            const lonDelta =
              dupe.longevity_score !== null && perfume.community.longevity_score !== null
                ? dupe.longevity_score - perfume.community.longevity_score
                : null;
            const silDelta =
              dupe.sillage_score !== null && perfume.community.sillage_score !== null
                ? dupe.sillage_score - perfume.community.sillage_score
                : null;

            return (
              <tr key={dupe.perfume_id}>
                <th scope="row">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="tabular-nums rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-white">
                        #{idx + 1}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300/90">
                        {dupe.brand}
                      </span>
                      {dupe.concentration_type !== "unknown" && (
                        <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-300">
                          {getConcentrationLabel(dupe.concentration_type, locale)}
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/parfum/${dupe.perfume_id}`}
                      className="font-display block text-lg leading-snug text-white hover:text-amber-200 transition-colors"
                    >
                      {dupe.name}
                    </Link>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <AutoFidelityBadge
                        tier={dupe.auto_fidelity_tier}
                        curatedGrade={dupe.curated_grade}
                        locale={locale}
                        compact
                      />
                      {dupe.perfume_id === bestMatchId && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-100">
                          <Crown className="h-2.5 w-2.5 text-amber-300" />
                          {isEn ? "Most faithful" : "Plus fidèle"}
                        </span>
                      )}
                      {dupe.perfume_id === bestLonId && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                          <Clock className="h-2.5 w-2.5" />
                          {isEn ? "Best longevity" : "Meilleure tenue"}
                        </span>
                      )}
                      {dupe.perfume_id === bestRatingId && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                          <Star className="h-2.5 w-2.5" />
                          {isEn ? "Top rated" : "Mieux noté"}
                        </span>
                      )}
                      {dupe.perfume_id === bestPriceId && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100">
                          <Gem className="h-2.5 w-2.5" />
                          {isEn ? "Best price" : "Meilleur prix"}
                        </span>
                      )}
                    </div>
                  </div>
                </th>

                <td data-label={isEn ? "Fidelity & Drydown" : "Fidélité & Fond"} className="tabular-nums">
                  <div className="text-right sm:text-left">
                    <span className="text-base font-semibold text-emerald-300">{pct}%</span>
                    {basePct !== null && (
                      <p className="text-[11px] text-slate-400">
                        {isEn ? `Drydown: ${basePct}%` : `Fond : ${basePct}%`}
                      </p>
                    )}
                  </div>
                </td>

                <td data-label={isEn ? "Longevity vs Ref." : "Tenue vs Original"} className="tabular-nums">
                  <div className="flex items-center gap-1.5 justify-end sm:justify-start">
                    <Clock className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    <span className="font-medium text-white">
                      {dupe.longevity_score !== null ? `${dupe.longevity_score.toFixed(1)}/5` : "—"}
                    </span>
                    {lonDelta !== null && Math.abs(lonDelta) >= 0.15 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          lonDelta > 0
                            ? "bg-emerald-500/18 text-emerald-200"
                            : "bg-white/[0.06] text-slate-300"
                        }`}
                      >
                        {lonDelta > 0 ? "+" : ""}
                        {lonDelta.toFixed(1)}
                      </span>
                    )}
                  </div>
                </td>

                <td data-label={isEn ? "Sillage vs Ref." : "Sillage vs Original"} className="tabular-nums">
                  <div className="flex items-center gap-1.5 justify-end sm:justify-start">
                    <Wind className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                    <span className="font-medium text-white">
                      {dupe.sillage_score !== null ? `${dupe.sillage_score.toFixed(1)}/4` : "—"}
                    </span>
                    {silDelta !== null && Math.abs(silDelta) >= 0.15 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          silDelta > 0
                            ? "bg-emerald-500/18 text-emerald-200"
                            : "bg-white/[0.06] text-slate-300"
                        }`}
                      >
                        {silDelta > 0 ? "+" : ""}
                        {silDelta.toFixed(1)}
                      </span>
                    )}
                  </div>
                </td>

                <td data-label={isEn ? "Rating" : "Note"} className="tabular-nums">
                  <div className="flex items-center gap-1 justify-end sm:justify-start">
                    <Star className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    <span className="font-medium text-white">
                      {dupe.rating_score !== null ? dupe.rating_score.toFixed(2) : "—"}
                    </span>
                  </div>
                </td>

                {showPriceColumn && (
                  <td data-label={isEn ? "Verified Price" : "Prix vérifié"} className="tabular-nums">
                    <span className="font-medium text-amber-100">
                      {dupe.price_per_100ml_eur !== null && dupe.price_per_100ml_eur !== undefined
                        ? `~${Math.round(dupe.price_per_100ml_eur)} €`
                        : "—"}
                    </span>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
