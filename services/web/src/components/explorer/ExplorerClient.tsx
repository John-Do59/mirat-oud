"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Filter, RotateCcw, Search, Sparkles } from "lucide-react";
import type {
  ConcentrationType,
  OlfactoryFamily,
  PaginatedPerfumesResponse,
  PerfumeSummary,
} from "@/lib/types";
import {
  CONCENTRATION_FILTER_OPTIONS,
  CONCENTRATION_LABELS,
  OLFACTORY_FAMILY_LIST,
  OLFACTORY_THEMES,
} from "@/lib/olfactory";
import { searchPerfumes } from "@/lib/api";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { PerfumeCard } from "@/components/glass/PerfumeCard";

const PAGE_SIZE = 18;

export function ExplorerClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [brand, setBrand] = useState(searchParams.get("brand") || "");
  const [family, setFamily] = useState<OlfactoryFamily | "">(
    (searchParams.get("family") as OlfactoryFamily) || ""
  );
  const [concentration, setConcentration] = useState<ConcentrationType | "">(
    (searchParams.get("concentration") as ConcentrationType) || ""
  );
  const [orientalOnly, setOrientalOnly] = useState(searchParams.get("oriental") === "true");
  const [gender, setGender] = useState<"" | "unisex" | "male" | "female">(
    (searchParams.get("gender") as "" | "unisex" | "male" | "female") || ""
  );
  const [sortBy, setSortBy] = useState<"popularity" | "rating" | "longevity" | "sillage" | "year">(
    (searchParams.get("sort") as "popularity" | "rating" | "longevity" | "sillage" | "year") ||
      "popularity"
  );
  const [page, setPage] = useState(Math.max(0, Number(searchParams.get("page") || "0")));

  const [data, setData] = useState<PaginatedPerfumesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<PerfumeSummary[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Synchronize filter state whenever URL search params change (e.g. navbar click or browser Back/Forward)
  const searchParamsKey = searchParams.toString();
  useEffect(() => {
    const params = new URLSearchParams(searchParamsKey);
    setQuery(params.get("q") || "");
    setBrand(params.get("brand") || "");
    setFamily((params.get("family") as OlfactoryFamily) || "");
    setConcentration((params.get("concentration") as ConcentrationType) || "");
    setOrientalOnly(params.get("oriental") === "true");
    setGender((params.get("gender") as "" | "unisex" | "male" | "female") || "");
    setSortBy(
      (params.get("sort") as "popularity" | "rating" | "longevity" | "sillage" | "year") ||
        "popularity"
    );
    setPage(Math.max(0, Number(params.get("page") || "0")));
  }, [searchParamsKey]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await searchPerfumes({ q: trimmed, limit: 6 });
        setSuggestions(res.items);
      } catch {
        setSuggestions([]);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await searchPerfumes({
        q: query.trim() || undefined,
        brand: brand.trim() || undefined,
        olfactory_family: family || undefined,
        concentration_type: concentration || undefined,
        is_oriental_house: orientalOnly ? true : undefined,
        gender: gender || undefined,
        sort_by: sortBy,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de chargement du catalogue.");
    } finally {
      setLoading(false);
    }
  }, [query, brand, family, concentration, orientalOnly, gender, sortBy, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadResults();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadResults]);

  function syncUrl(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(next).forEach(([k, v]) => {
      if (!v) params.delete(k);
      else params.set(k, v);
    });
    const qs = params.toString();
    router.replace(qs ? `/explorer?${qs}` : "/explorer", { scroll: false });
  }

  function handleReset() {
    setQuery("");
    setBrand("");
    setFamily("");
    setConcentration("");
    setOrientalOnly(false);
    setGender("");
    setSortBy("popularity");
    setPage(0);
    router.replace("/explorer", { scroll: false });
  }

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 0;

  return (
    <div className="relative">
      <AmbientOrbs family={family || "amber_oriental"} />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-16">
        {/* Boutique Vitrine Header Banner (Adaptive Dark Obsidian <-> Light Haussmann) */}
        <div className="neo-visual-card group relative mb-6 min-h-[280px] sm:min-h-[360px] lg:min-h-[440px] px-6 sm:px-9 py-7 sm:py-9 flex flex-wrap items-end justify-between gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/boutique-flagship-dark.webp"
            alt="Vitrine-bibliothèque royale Mir'at Oud"
            className="theme-dark-only absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.03]"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/boutique-gallery-light.webp"
            alt="Galerie-vitrine haussmannienne Mir'at Oud"
            className="theme-light-only absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#050406]/90 via-[#050406]/45 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050406]/65 via-transparent to-transparent"
          />
          <div className="relative z-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-200/95">
              Encyclopédie Olfactive · Vitrine Complète
            </p>
            <h1 className="font-display mt-1 text-4xl sm:text-5xl font-medium tracking-[0.01em] text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
              Explorer les <span className="italic text-gold-gradient">Parfums</span>
            </h1>
          </div>
          {data && (
            <p className="relative z-10 rounded-full border border-amber-300/30 bg-[#050406]/70 px-4 py-1.5 text-xs sm:text-sm text-amber-100 font-mono backdrop-blur-md">
              {data.total.toLocaleString("fr-FR")} résultat{data.total > 1 ? "s" : ""}
            </p>
          )}
        </div>

        {/* Liquid Glass Filter Panel */}
        <GlassCard padding="md" className="relative z-30 mb-8 space-y-5 overflow-visible">
          {/* Row 1: Search + Brand + Sort */}
          <div className="relative z-30 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="relative md:col-span-6">
              <label htmlFor="explorer-search" className="sr-only">
                Rechercher un parfum
              </label>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-300/80" />
              <input
                id="explorer-search"
                type="search"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setShowSuggestions(false);
                }}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                  setPage(0);
                  syncUrl({ q: e.target.value || null, page: null });
                }}
                placeholder="Ex. La Nuit de l'Homme YSL, Althaïr, Khamrah, Aventus…"
                className="glass-input w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm placeholder:text-slate-400"
              />

              {showSuggestions && query.trim().length >= 2 && suggestions.length > 0 && (
                <div className="glass-dropdown absolute left-0 right-0 top-full z-50 mt-2 max-h-[420px] overflow-y-auto rounded-2xl p-2">
                  <ul className="divide-y divide-white/[0.06]">
                    {suggestions.map((item) => {
                      const famTheme = OLFACTORY_THEMES[item.olfactory_family];
                      return (
                        <li
                          key={item.perfume_id}
                          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 hover:bg-white/[0.07] transition-colors"
                        >
                          <Link
                            href={`/parfum/${item.perfume_id}`}
                            onClick={() => setShowSuggestions(false)}
                            className="min-w-0 flex-1"
                          >
                            <p className="font-display text-lg font-medium text-white truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {item.brand} {item.year ? `• ${item.year}` : ""}
                            </p>
                          </Link>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className="hidden sm:inline-block rounded-full px-2 py-0.5 text-[10px] font-medium"
                              style={{
                                backgroundColor: famTheme.badgeBg,
                                border: `1px solid ${famTheme.badgeBorder}`,
                                color: famTheme.badgeText,
                              }}
                            >
                              {famTheme.labelFr}
                            </span>
                            <Link
                              href={`/parfum/${item.perfume_id}#dupes-orientaux`}
                              className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-400/25 transition-colors"
                            >
                              Dupes →
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>

            <div className="md:col-span-3">
              <label htmlFor="explorer-concentration" className="sr-only">
                Filtrer par concentration
              </label>
              <select
                id="explorer-concentration"
                value={concentration}
                onChange={(e) => {
                  const val = e.target.value as ConcentrationType | "";
                  setConcentration(val);
                  setPage(0);
                  syncUrl({ concentration: val || null, page: null });
                }}
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
              >
                <option value="">Toutes concentrations</option>
                {CONCENTRATION_FILTER_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {CONCENTRATION_LABELS[c].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="explorer-sort" className="sr-only">
                Trier par
              </label>
              <select
                id="explorer-sort"
                value={sortBy}
                onChange={(e) => {
                  const val = e.target.value as typeof sortBy;
                  setSortBy(val);
                  setPage(0);
                  syncUrl({ sort: val, page: null });
                }}
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
              >
                <option value="popularity">Tri : Popularité</option>
                <option value="longevity">Tri : Meilleure Tenue</option>
                <option value="sillage">Tri : Plus fort Sillage</option>
                <option value="rating">Tri : Meilleure Note</option>
                <option value="year">Tri : Plus récents</option>
              </select>
            </div>
          </div>

          {/* Row 2: 5 Olfactory Family Editorial Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-slate-400 mr-1">
              <Filter className="h-3.5 w-3.5" /> Famille :
            </span>
            <button
              type="button"
              onClick={() => {
                setFamily("");
                setPage(0);
                syncUrl({ family: null, page: null });
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                family === ""
                  ? "border border-white/30 bg-white/15 text-white"
                  : "border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white"
              }`}
            >
              Toutes
            </button>
            {OLFACTORY_FAMILY_LIST.map((fam) => {
              const active = family === fam.id;
              return (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => {
                    const next = active ? "" : fam.id;
                    setFamily(next);
                    setPage(0);
                    syncUrl({ family: next || null, page: null });
                  }}
                  style={
                    active
                      ? {
                          backgroundColor: fam.badgeBg,
                          borderColor: fam.badgeBorder,
                          color: fam.badgeText,
                        }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? ""
                      : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fam.iconAsset}
                    alt={fam.heroIngredientLabel}
                    width={18}
                    height={18}
                    loading="lazy"
                    className="h-4.5 w-4.5 object-contain"
                  />
                  {fam.labelFr}
                </button>
              );
            })}
          </div>

          {/* Row 3: Oriental toggle + Gender + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !orientalOnly;
                  setOrientalOnly(next);
                  setPage(0);
                  syncUrl({ oriental: next ? "true" : null, page: null });
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  orientalOnly
                    ? "border-amber-300/45 bg-amber-400/20 text-amber-100"
                    : "border-white/12 bg-white/[0.04] text-slate-300 hover:border-amber-300/30"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Maisons Orientales uniquement
              </button>

              {(["", "unisex", "male", "female"] as const).map((g) => (
                <button
                  key={g || "all"}
                  type="button"
                  onClick={() => {
                    setGender(g);
                    setPage(0);
                    syncUrl({ gender: g || null, page: null });
                  }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    gender === g
                      ? "border-white/30 bg-white/15 text-white"
                      : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                  }`}
                >
                  {g === "" ? "Tous genres" : g === "unisex" ? "Mixte" : g === "male" ? "Masculin" : "Féminin"}
                </button>
              ))}

              {brand && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-1 text-xs text-amber-100">
                  Maison : {brand}
                  <button
                    type="button"
                    onClick={() => {
                      setBrand("");
                      syncUrl({ brand: null });
                    }}
                    className="ml-1 text-amber-200 hover:text-white cursor-pointer"
                    aria-label="Retirer le filtre maison"
                  >
                    ×
                  </button>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Réinitialiser
            </button>
          </div>
        </GlassCard>

        {/* Results Grid */}
        {error ? (
          <GlassCard className="border-rose-400/30 text-center text-sm text-rose-200">
            {error}
          </GlassCard>
        ) : loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="glass-panel h-56 animate-pulse rounded-3xl bg-white/[0.04]"
              />
            ))}
          </div>
        ) : data && data.items.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {data.items.map((perfume) => (
                <PerfumeCard key={perfume.perfume_id} perfume={perfume} />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => {
                    const next = Math.max(0, page - 1);
                    setPage(next);
                    syncUrl({ page: next > 0 ? String(next) : null });
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-200 disabled:opacity-40 hover:border-amber-300/40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" /> Précédent
                </button>
                <span className="text-xs font-mono text-slate-300">
                  Page {page + 1} / {totalPages.toLocaleString("fr-FR")}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => {
                    const next = page + 1;
                    setPage(next);
                    syncUrl({ page: String(next) });
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-200 disabled:opacity-40 hover:border-amber-300/40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Suivant <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        ) : (
          <GlassCard className="text-center py-12">
            <p className="text-base font-medium text-white">Aucun parfum trouvé pour ces filtres.</p>
            <p className="mt-1 text-xs text-slate-400">
              Essayez d&apos;élargir la concentration ou la famille olfactive.
            </p>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
