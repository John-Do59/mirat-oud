"use client";

import React, { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Crown,
  FlaskConical,
  Search,
  Sparkles,
  TrendingUp,
  Wind,
  Zap,
} from "lucide-react";
import type {
  FamilyDistributionItem,
  OlfactoryFamily,
  OrientalHouseSummary,
  PerfumeSummary,
  TrendingPerfumesResponse,
} from "@/lib/types";
import { slugifyBrand } from "@/lib/seo";
import { searchPerfumes } from "@/lib/api";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { PerfumeCard } from "@/components/glass/PerfumeCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";
import { PerfumeSuggestionsDropdown } from "@/components/glass/PerfumeSuggestionsDropdown";
import { CinematicFragranceShowcase } from "@/components/home/CinematicFragranceShowcase";
import { SaasPillarsSection } from "@/components/home/SaasPillarsSection";
import { OlfactoryStylesSection } from "@/components/home/OlfactoryStylesSection";
import { EditorialCampaignSection } from "@/components/home/EditorialCampaignSection";
import { TrendingPerfumesStrip } from "@/components/home/TrendingPerfumesStrip";
import { Reveal } from "@/components/motion/Reveal";
import { TextReveal } from "@/components/motion/TextReveal";

interface HomeInteractiveProps {
  featuredOriental: PerfumeSummary[];
  familyStats: FamilyDistributionItem[];
  orientalHouses: OrientalHouseSummary[];
  trendingData?: TrendingPerfumesResponse | null;
}

const ICONIC_SHORTCUTS = [
  { id: "5521", label: "YSL La Nuit de l'Homme" },
  { id: "84109", label: "PdM Althaïr" },
  { id: "75805", label: "Lattafa Khamrah" },
  { id: "9828", label: "Creed Aventus" },
  { id: "33519", label: "Baccarat Rouge 540" },
];

const KEY_METRICS = [
  { value: "140 237", label: "Fragrances analysées", sub: "Encyclopédie complète" },
  { value: "7 887", label: "Parfums Orientaux", sub: "Maisons du Golfe & Niche" },
  { value: "9 562", label: "Correspondances", sub: "Validées communauté" },
  { value: "2 584", label: "Notes & Ingrédients", sub: "Pyramides & accords détaillés" },
];

export function HomeInteractive({
  featuredOriental,
  familyStats,
  orientalHouses,
  trendingData = null,
}: HomeInteractiveProps) {
  const locale = useLocale() as AppLocale;
  const isEn = locale === "en";
  const router = useRouter();
  const [activeFamily, setActiveFamily] = useState<OlfactoryFamily>("amber_oriental");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PerfumeSummary[]>([]);
  const [searching, setSearching] = useState(false);

  const keyMetrics = isEn
    ? [
        { value: "140,237", label: "Fragrances analyzed", sub: "Complete encyclopedia" },
        { value: "7,887", label: "Oriental Perfumes", sub: "Gulf & Niche Houses" },
        { value: "9,562", label: "Verified Matches", sub: "Community validated" },
        { value: "2,584", label: "Notes & Ingredients", sub: "Detailed pyramids & accords" },
      ]
    : KEY_METRICS;

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchPerfumes({ q: trimmed, limit: 6 });
        setSuggestions(res.items);
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 240);
    return () => clearTimeout(timer);
  }, [query]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/explorer?q=${encodeURIComponent(trimmed)}` : "/explorer");
  }

  return (
    <div className="relative">
      <AmbientOrbs family={activeFamily} />

      {/* 1. HERO SAAS — BANNIÈRE CINÉMATIQUE FUSIONNÉE + RECHERCHE INSTANTANÉE */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-14">
        {/* Cinematic Neo-Glass Hero Banner right below the Liquid Glass navbar */}
        <div className="neo-visual-card relative mb-10 sm:mb-12 rounded-[28px] sm:rounded-[34px] border border-amber-300/20 bg-[#06080E] overflow-hidden">
          {/* Desktop full-bleed background visual (left: mirror + flacon + ingredients, right: clean midnight space) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/hero-mirror-banner.webp"
            alt="Mir'at Oud — مِرْآة العُود : miroir oriental, flacon ambré, oud, rose, safran, vanille et ambre"
            width={1344}
            height={756}
            fetchPriority="high"
            className="hidden lg:block absolute inset-0 h-full w-full object-cover object-left"
          />
          {/* Subtle luxury gradient blending the right midnight space cleanly for crisp typography */}
          <div
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-[#06080E]/35 to-[#06080E]/92"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#06080E]/80 to-transparent"
          />

          {/* Mobile/Tablet crisp 16:9 visual stacked on top */}
          <div className="relative lg:hidden aspect-[16/9] w-full overflow-hidden bg-[#06080E]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/hero-mirror-banner.webp"
              alt="Mir'at Oud — مِرْآة العُود : miroir oriental, flacon ambré, oud, rose, safran, vanille et ambre"
              width={1344}
              height={756}
              fetchPriority="high"
              className="h-full w-full object-cover object-left"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#06080E] to-transparent"
            />
          </div>

          {/* Right-aligned Brand Identity & Hero Actions over the dark obsidian space */}
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center lg:min-h-[560px] xl:min-h-[640px]">
            <div className="hidden lg:block lg:col-span-6 xl:col-span-6" aria-hidden="true" />
            <div className="lg:col-span-6 xl:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left px-6 py-7 sm:px-10 sm:py-9 lg:pl-8 lg:pr-12 xl:pr-14">
              <div className="flex items-center gap-3 mb-4">
                <div className="relative shrink-0">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2 rounded-full bg-amber-400/25 blur-xl"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/mirat-oud-medallion-256.webp?v=2"
                    alt="Emblème officiel Mir'at Oud"
                    width={52}
                    height={52}
                    className="relative z-10 h-11 w-11 sm:h-12 sm:w-12 rounded-full object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.85)]"
                  />
                </div>
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/35 bg-amber-400/12 px-3.5 py-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-200 backdrop-blur-md">
                  <Sparkles className="h-3.5 w-3.5" />
                  {isEn ? "Oriental Perfumery & AI" : "Parfumerie Orientale & IA"}
                </span>
              </div>

              <span
                lang="ar"
                dir="rtl"
                className="font-arabic text-arabic-gold text-5xl sm:text-6xl xl:text-[74px] leading-[1.15] tracking-normal"
              >
                مِرْآة العُود
              </span>

              <p className="font-display mt-0.5 text-4xl sm:text-5xl xl:text-[60px] font-medium leading-[1.02] tracking-[0.04em] text-white">
                Mir&apos;at <span className="italic text-gold-gradient">Oud</span>
              </p>

              <div className="mt-3 flex items-center gap-3">
                <span className="h-px w-8 sm:w-12 bg-gradient-to-r from-transparent to-amber-300/55" />
                <span className="text-[11px] sm:text-xs font-medium uppercase tracking-[0.34em] text-amber-200/90">
                  by Mory AI Labs
                </span>
                <span className="h-px w-8 sm:w-12 bg-gradient-to-l from-transparent to-amber-300/55" />
              </div>

              <p className="mt-4 max-w-md text-xs sm:text-sm leading-relaxed text-slate-300">
                {isEn ? (
                  <>
                    The olfactory mirror that finds the closest Oriental alternative across{" "}
                    <span className="font-semibold text-white">140,237 fragrances</span> and
                    predicts longevity, sillage, and seasonality before you buy.
                  </>
                ) : (
                  <>
                    Le miroir olfactif qui déniche l&apos;alternative orientale exacte parmi{" "}
                    <span className="font-semibold text-white">140 237 fragrances</span> et prédit
                    tenue, sillage et saisonnalité avant d&apos;acheter.
                  </>
                )}
              </p>

              {/* Primary SaaS CTAs directly above the fold */}
              <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-3">
                <Link
                  href="/explorer"
                  className="luxury-btn-feedback inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 px-5 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-slate-950 shadow-[0_0_32px_-4px_rgba(245,158,11,0.65)] hover:from-amber-300 hover:to-amber-500"
                >
                  {isEn ? "Explore catalog" : "Explorer le catalogue"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/predicteur"
                  className="luxury-btn-feedback inline-flex items-center gap-2 rounded-full border border-white/18 bg-white/[0.07] px-5 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-medium text-white backdrop-blur-xl hover:border-amber-300/45 hover:text-amber-100"
                >
                  <FlaskConical className="h-4 w-4 text-amber-300" />
                  {isEn ? "Try AI Studio" : "Essayer le Studio IA"}
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* LEFT: Clear SaaS Value Proposition + Instant Search */}
          <div className="lg:col-span-7 space-y-6">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-medium leading-[1.05] tracking-[0.01em] text-white">
              {isEn ? (
                <>
                  Find your{" "}
                  <span className="italic text-gold-gradient">perfect Oriental alternative</span>,
                  explained by AI.
                </>
              ) : (
                <>
                  Trouvez l&apos;{" "}
                  <span className="italic text-gold-gradient">alternative orientale parfaite</span>,
                  expliquée par l&apos;IA.
                </>
              )}
            </h1>

            <p className="max-w-xl text-sm sm:text-base leading-relaxed text-slate-300">
              {isEn ? (
                <>
                  <strong className="font-semibold text-white">Mir&apos;at Oud</strong> compares
                  the olfactory DNA of{" "}
                  <span className="font-semibold text-white">140,237 fragrances</span> to surface
                  the closest Oriental alternatives in{" "}
                  <span className="text-amber-200">Extrait</span> or{" "}
                  <span className="text-amber-200">Eau de Parfum</span>, predict longevity and
                  sillage, and reveal each note&apos;s impact via our{" "}
                  <span className="text-white">olfactory AI</span>.
                </>
              ) : (
                <>
                  <strong className="font-semibold text-white">Mir&apos;at Oud</strong> compare
                  l&apos;ADN olfactif de{" "}
                  <span className="font-semibold text-white">140 237 fragrances</span> pour
                  dénicher les meilleures alternatives orientales en{" "}
                  <span className="text-amber-200">Extrait</span> ou{" "}
                  <span className="text-amber-200">Eau de Parfum</span>, prédire leur tenue et leur
                  sillage, et révéler l&apos;impact de chaque note grâce à notre{" "}
                  <span className="text-white">IA olfactive</span>.
                </>
              )}
            </p>

            {/* Secondary quick link to personal Wardrobe */}
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/connexion"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2 text-xs font-medium text-amber-200 hover:border-amber-300/45 hover:bg-amber-400/10 transition-all"
              >
                {isEn ? "Create my free Wardrobe →" : "Créer ma Garde-Robe gratuite →"}
              </Link>
            </div>

            {/* Live Instant Search Bar (Try the SaaS immediately) */}
            <div className="relative z-30 pt-2 max-w-xl">
              <form onSubmit={handleSearchSubmit} className="relative">
                <label htmlFor="hero-search" className="sr-only">
                  {isEn
                    ? "Try instantly: search a reference perfume or house"
                    : "Testez immédiatement : recherchez un parfum de référence ou une maison"}
                </label>
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-amber-300/85" />
                <input
                  id="hero-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  enterKeyHint="search"
                  placeholder={
                    isEn
                      ? "Try live: Aventus, Althaïr, Khamrah, Tobacco Vanille…"
                      : "Testez en direct : Aventus, Althaïr, Khamrah, Tobacco Vanille…"
                  }
                  className="glass-input w-full rounded-full py-3.5 pl-11 pr-28 text-sm placeholder:text-slate-400 shadow-[0_18px_46px_-16px_rgba(0,0,0,0.85)]"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full border border-white/18 bg-white/[0.10] px-4 py-2 text-xs font-semibold text-white hover:border-amber-300/45 hover:bg-amber-400/20 hover:text-amber-100 transition-all cursor-pointer"
                >
                  {isEn ? "Search" : "Rechercher"}
                </button>
              </form>

              {/* Live Instant Suggestions Dropdown */}
              {(suggestions.length > 0 || searching) && query.trim().length >= 2 && (
                <PerfumeSuggestionsDropdown
                  items={suggestions}
                  loading={searching}
                  mode="link"
                />
              )}

              {/* Iconic Shortcut Pills */}
              <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-[0.18em] text-slate-500 mr-1">
                  {isEn ? "Examples:" : "Exemples :"}
                </span>
                {ICONIC_SHORTCUTS.map((sc) => (
                  <Link
                    key={sc.id}
                    href={`/parfum/${sc.id}`}
                    className="rounded-full border border-white/[0.11] bg-white/[0.035] px-2.5 py-1 text-[11px] text-slate-300 hover:border-amber-300/40 hover:bg-amber-400/10 hover:text-amber-100 transition-colors"
                  >
                    {sc.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: Interactive Neo-Glass Product Showcase */}
          <div className="lg:col-span-5">
            <GlassCard padding="lg" className="space-y-5">
              {/* Showcase Header */}
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.09] pb-3.5">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300">
                    <Zap className="h-3 w-3" />
                    {isEn ? "Affinity & AI Engine Preview" : "Aperçu Moteur d'Affinité & IA"}
                  </span>
                  <p className="font-display text-xl text-white mt-0.5">
                    {isEn ? "Instant Olfactory Matchup" : "Duel Olfactif Instantané"}
                  </p>
                </div>
                <span className="tabular-nums rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-200">
                  {isEn ? "Instant analysis" : "Analyse instantanée"}
                </span>
              </div>

              {/* Reference -> Oriental Dupe Visual Comparison */}
              <div className="grid grid-cols-11 items-center gap-2">
                <div className="col-span-4 glass-alcove rounded-2xl p-3 flex flex-col items-center text-center">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400 mb-1">
                    {isEn ? "Niche Reference" : "Référence Niche"}
                  </span>
                  <BottleSilhouette family="gourmand" isOriental={false} size="sm" />
                  <p className="font-display text-base font-medium text-white mt-1.5 leading-tight">
                    Althaïr
                  </p>
                  <p className="text-[10px] text-slate-400 truncate max-w-full">
                    Parfums de Marly
                  </p>
                </div>

                <div className="col-span-3 flex flex-col items-center justify-center gap-1.5">
                  <DupeMatchRing similarityScore={0.91} size={66} />
                  <span className="text-[10px] font-medium text-amber-200 text-center">
                    {isEn ? "Shared DNA" : "ADN commun"}
                  </span>
                </div>

                <div className="col-span-4 glass-alcove rounded-2xl p-3 flex flex-col items-center text-center border-amber-300/25">
                  <span className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-amber-300 mb-1">
                    <Crown className="h-2.5 w-2.5" />
                    {isEn ? "Oriental Alternative" : "Alternative Orientale"}
                  </span>
                  <BottleSilhouette family="amber_oriental" isOriental={true} size="sm" />
                  <p className="font-display text-base font-medium text-amber-100 mt-1.5 leading-tight">
                    Extrait / EDP
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {isEn ? "Gulf Houses" : "Maisons du Golfe"}
                  </p>
                </div>
              </div>

              {/* Accord & Verdict Indicators */}
              <div className="glass-capsule rounded-2xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {isEn ? "Community validated" : "Validé par la communauté"}
                  </span>
                  <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                    <TrendingUp className="h-3 w-3" />
                    {isEn ? "+0.4 Longevity" : "+0.4 Tenue"}
                  </span>
                </div>

                <div className="space-y-1.5 pt-1 text-[11px]">
                  {[
                    { name: isEn ? "Bourbon Vanilla" : "Vanille Bourbon", pct: 95, color: "#FDBA74" },
                    { name: isEn ? "Amber & Cinnamon" : "Ambre & Cannelle", pct: 84, color: "#F59E0B" },
                    { name: isEn ? "Praline & Guaiac Wood" : "Praline & Bois de Gaïac", pct: 72, color: "#EA580C" },
                  ].map((bar) => (
                    <div key={bar.name} className="flex items-center gap-2.5">
                      <span className="w-32 truncate text-slate-300">{bar.name}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${bar.pct}%`,
                            background: `linear-gradient(90deg, ${bar.color}88 0%, ${bar.color} 100%)`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mini CatBoost + TreeSHAP Preview Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/20 bg-amber-400/[0.06] px-3.5 py-2.5 text-[11px]">
                <div className="flex items-center gap-3 tabular-nums text-slate-200">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-amber-300" />
                    {isEn ? "AI Longevity" : "Tenue IA"} <strong className="text-white">4.3/5</strong>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wind className="h-3.5 w-3.5 text-sky-300" />
                    Sillage <strong className="text-white">3.1/4</strong>
                  </span>
                </div>
                <Link
                  href="/parfum/84109"
                  className="font-semibold text-amber-200 hover:text-amber-100 transition-colors"
                >
                  {isEn ? "Open full profile →" : "Ouvrir cette fiche →"}
                </Link>
              </div>
            </GlassCard>
          </div>
        </div>

        {/* 2. KEY METRICS CREDIBILITY BAR */}
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          {keyMetrics.map((m, idx) => (
            <Reveal key={m.label} delay={idx * 0.06} y={16}>
              <div className="glass-capsule h-full rounded-2xl px-5 py-4 transition-colors hover:border-amber-300/35">
                <p className="font-display text-3xl sm:text-4xl font-medium text-gold-gradient">
                  {m.value}
                </p>
                <p className="mt-1 text-xs font-semibold text-white">{m.label}</p>
                <p className="text-[11px] text-slate-400">{m.sub}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 2B. INTERACTIVE 2.5D CINEMATIC FRAGRANCE SHOWCASE */}
      <Reveal y={28}>
        <CinematicFragranceShowcase locale={locale} onActiveFamilyChange={setActiveFamily} />
      </Reveal>

      {/* 3 & 4. LES 3 PILIERS DU SAAS + PARCOURS 3 ÉTAPES */}
      <SaasPillarsSection locale={locale} />

      {/* 5. EDITORIAL 5 OLFACTORY STYLES (Interactive Ambient Orbs Demo) */}
      <OlfactoryStylesSection
        locale={locale}
        familyStats={familyStats}
        activeFamily={activeFamily}
        onSelectFamily={setActiveFamily}
      />

      {/* 5B. EDITORIAL CAMPAIGN — POUR ELLE, MIXTE & POUR LUI */}
      <EditorialCampaignSection locale={locale} />

      {/* 6. LIVE CATALOG PREVIEW — WEEKLY TRENDING + FEATURED ORIENTAL GEMS + TOP HOUSES */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-14">
        <TrendingPerfumesStrip trendingData={trendingData} locale={locale} />

        <div>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
                <Sparkles className="h-3.5 w-3.5" />
                {isEn ? "Live Catalog Preview" : "Aperçu Live du Catalogue"}
              </p>
              <TextReveal as="h2" className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
                {isEn ? "Oriental Gems & Bestsellers" : "Pépites & Best-sellers Orientaux"}
              </TextReveal>
            </div>
            <Link
              href="/explorer?oriental=true"
              className="luxury-btn-feedback inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-300/40 hover:text-amber-100"
            >
              {isEn ? "Full Oriental catalog" : "Tout le catalogue oriental"}{" "}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {featuredOriental.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {featuredOriental.map((perfume, idx) => (
                <Reveal key={perfume.perfume_id} delay={Math.min(idx * 0.05, 0.25)} className="h-full">
                  <PerfumeCard perfume={perfume} locale={locale} />
                </Reveal>
              ))}
            </div>
          ) : (
            <GlassCard className="text-center text-sm text-slate-400">
              {isEn
                ? "Catalog loading… Please refresh in a moment."
                : "Catalogue en cours de chargement… Veuillez actualiser dans un instant."}
            </GlassCard>
          )}
        </div>

        {/* Top Oriental Houses */}
        <Reveal>
          <GlassCard padding="lg">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
                {isEn ? "Gulf & Middle Eastern Houses" : "Maisons du Golfe & Orientales"}
              </p>
              <TextReveal as="h2" className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
                {isEn ? "Top Indexed Oriental Houses" : "Top Maisons Orientales Référencées"}
              </TextReveal>
            </div>
            <Link
              href="/explorer?oriental=true"
              className="text-xs font-medium text-amber-200 hover:text-amber-100"
            >
              {isEn ? "Explore all houses →" : "Explorer toutes les maisons →"}
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
            {orientalHouses.slice(0, 12).map((house) => (
              <Link
                key={house.brand_normalized}
                href={`/maisons/${slugifyBrand(house.brand)}`}
                className="glass-capsule luxury-btn-feedback rounded-2xl p-3.5 hover:border-amber-300/45"
              >
                <p className="text-sm font-semibold text-white truncate">{house.brand}</p>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {house.perfume_count} {isEn ? "refs" : "réf."}
                  </span>
                  {house.avg_longevity && (
                    <span className="text-amber-200/90">{house.avg_longevity.toFixed(1)}/5</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
          </GlassCard>
        </Reveal>
      </section>

      {/* 7. FINAL SAAS CONVERSION CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <Reveal>
          <div className="neo-visual-card group relative min-h-[440px] lg:min-h-[540px] flex items-center justify-center text-center px-6 py-14 sm:py-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/boutique-5-elixirs-dark.webp"
              alt="Mir'at Oud 5 Elixirs showcase"
              loading="lazy"
              className="theme-dark-only css-scroll-parallax absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.03]"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/boutique-gallery-light.webp"
              alt="Mir'at Oud boutique gallery"
              loading="lazy"
              className="theme-light-only css-scroll-parallax absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.03]"
            />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(7,9,15,0.68)_0%,rgba(7,9,15,0.82)_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07090f]/85 via-transparent to-[#07090f]/55"
          />

          <div className="relative z-10 mx-auto max-w-2xl space-y-5">
            <div className="flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/mirat-oud-medallion-256.webp?v=2"
                alt="Mir'at Oud"
                width={84}
                height={84}
                loading="lazy"
                className="h-20 w-20 rounded-full object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)]"
              />
            </div>
            <span
              lang="ar"
              dir="rtl"
              className="font-arabic text-arabic-gold block text-3xl sm:text-4xl"
            >
              مِرْآة العُود
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-medium text-white leading-tight drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)]">
              {isEn ? (
                <>
                  Ready to discover your next{" "}
                  <span className="italic text-gold-gradient">Oriental signature</span>?
                </>
              ) : (
                <>
                  Prêt à découvrir votre prochaine{" "}
                  <span className="italic text-gold-gradient">signature orientale</span> ?
                </>
              )}
            </h2>
            <p className="text-sm sm:text-base text-slate-200/95">
              {isEn
                ? "Create your free Olfactory Wardrobe in 10 seconds or launch the AI Predictive Studio right now."
                : "Créez votre Garde-Robe olfactive gratuite en 10 secondes ou testez dès maintenant le Studio Prédictif IA."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/connexion"
                className="luxury-btn-feedback inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 px-7 py-3.5 text-sm font-semibold text-slate-950 shadow-[0_0_32px_-4px_rgba(245,158,11,0.65)] hover:from-amber-300 hover:to-amber-500"
              >
                {isEn ? "Create my free account" : "Créer mon compte gratuit"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/predicteur"
                className="luxury-btn-feedback inline-flex items-center gap-2 rounded-full border border-white/22 bg-[#090c14]/65 px-7 py-3.5 text-sm font-medium text-white backdrop-blur-xl hover:border-amber-300/50 hover:text-amber-100"
              >
                <FlaskConical className="h-4 w-4 text-amber-300" />
                {isEn ? "Launch AI Predictive Studio" : "Lancer le Studio Prédictif IA"}
              </Link>
            </div>
          </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
