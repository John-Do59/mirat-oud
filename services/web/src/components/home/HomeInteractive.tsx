"use client";

import React, { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  FlaskConical,
  GitCompareArrows,
  Heart,
  Search,
  ShieldCheck,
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
} from "@/lib/types";
import {
  OLFACTORY_FAMILY_LIST,
  getFamilyDescription,
  getFamilyHeroIngredient,
  getFamilyLabel,
  getFamilyTag,
} from "@/lib/olfactory";
import { getFamilySlug, slugifyBrand } from "@/lib/seo";
import { searchPerfumes } from "@/lib/api";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { PerfumeCard } from "@/components/glass/PerfumeCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";
import { PerfumeSuggestionsDropdown } from "@/components/glass/PerfumeSuggestionsDropdown";
import { CinematicFragranceShowcase } from "@/components/home/CinematicFragranceShowcase";
import { Reveal } from "@/components/motion/Reveal";
import { TextReveal } from "@/components/motion/TextReveal";
import { TiltSpotlightCard } from "@/components/motion/TiltSpotlightCard";

interface HomeInteractiveProps {
  featuredOriental: PerfumeSummary[];
  familyStats: FamilyDistributionItem[];
  orientalHouses: OrientalHouseSummary[];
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

const SAAS_PILLARS = [
  {
    num: "01",
    badge: "Affinité Olfactive Orientale",
    title: "Trouvez l'alternative orientale exacte",
    description:
      "Comparez n'importe quel parfum de niche ou de créateur aux meilleures maisons orientales (Lattafa, Armaf, Rasasi, Afnan, Swiss Arabian…). Filtrez directement par concentration : Extrait de Parfum, EDP Intense, Élixir ou Attar.",
    highlights: [
      "Score de ressemblance ADN olfactif (accords + pyramide)",
      "Écarts de tenue & sillage face au parfum original",
      "Badges « Validé communauté » sur 9 562 paires",
    ],
    href: "/parfum/84109#dupes-orientaux",
    cta: "Voir un duel en direct",
    image: "/brand/boutique-flagship-dark.webp",
    imageAlt: "Vitrine-bibliothèque royale Mir'at Oud aux arches moucharabieh dorées",
    icon: GitCompareArrows,
  },
  {
    num: "02",
    badge: "Analyse Prédictive IA",
    title: "Prédisez tenue & sillage avant d'acheter",
    description:
      "Ne misez plus à l'aveugle : notre intelligence olfactive analyse accords, notes et concentration pour estimer la tenue, la projection et la saison idéale — en expliquant le rôle de chaque ingrédient.",
    highlights: [
      "Prédiction sur 140k parfums et sur vos formules sur-mesure",
      "Impact détaillé de chaque note sur la tenue (+ / -)",
      "Guide de port complet : saisons, Jour/Nuit & qualité/prix",
    ],
    href: "/predicteur",
    cta: "Ouvrir le Studio IA",
    image: "/brand/boutique-atelier-ia.webp",
    imageAlt: "Atelier du parfumeur IA Mir'at Oud aux molécules dorées et vitrines d'essences",
    icon: FlaskConical,
  },
  {
    num: "03",
    badge: "Espace Personnel Privé",
    title: "Pilotez votre Garde-Robe Olfactive",
    description:
      "Centralisez vos flacons possédés, vos envies (wishlist) et vos comparaisons d'alternatives orientales dans un coffre personnel chiffré, synchronisé sur tous vos appareils.",
    highlights: [
      "Collection structurée (Coup de cœur, Possédé, Wishlist, Testé)",
      "Sauvegarde de vos meilleurs duels olfactifs",
      "Ambiance Liquid Glass adaptée à votre famille signature",
    ],
    href: "/garde-robe",
    cta: "Créer ma Garde-Robe",
    image: "/brand/boutique-5-elixirs-dark.webp",
    imageAlt: "Étale complète des 5 élixirs Mir'at Oud devant vitrine orientale rétro-éclairée",
    icon: Heart,
  },
];

const WORKFLOW_STEPS = [
  {
    step: "Étape 01",
    title: "Choisissez une fragrance",
    detail:
      "Tapez le nom d'un parfum culte (ex. Althaïr, Aventus, Tobacco Vanille) ou filtrez les 140 237 références par style olfactif.",
    icon: Search,
  },
  {
    step: "Étape 02",
    title: "Filtrez les alternatives orientales",
    detail:
      "Ciblez un Extrait de Parfum ou une Eau de Parfum, comparez les notes communes et lisez le verdict Tenue / Sillage.",
    icon: Compass,
  },
  {
    step: "Étape 03",
    title: "Validez avec l'IA & sauvegardez",
    detail:
      "Inspectez la frise d'évolution sur peau, le récit maison et l'impact des notes, puis enregistrez le flacon dans votre Garde-Robe.",
    icon: Sparkles,
  },
];

export function HomeInteractive({
  featuredOriental,
  familyStats,
  orientalHouses,
}: HomeInteractiveProps) {
  const locale = useLocale() as AppLocale;
  const isEn = locale === "en";
  const numLocale = isEn ? "en-US" : "fr-FR";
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

  const saasPillars = isEn
    ? [
        {
          ...SAAS_PILLARS[0],
          badge: "Oriental Olfactory Affinity",
          title: "Find the closest Oriental alternative",
          description:
            "Compare any niche or designer fragrance against leading Middle Eastern houses (Lattafa, Armaf, Rasasi, Afnan, Swiss Arabian…). Filter directly by concentration: Extrait de Parfum, EDP Intense, Elixir, or Attar.",
          highlights: [
            "Olfactory DNA similarity score (accords + pyramid)",
            "Longevity & sillage deltas vs. the reference fragrance",
            "Community-validated badges across 9,562 pairs",
          ],
          cta: "View a live matchup",
        },
        {
          ...SAAS_PILLARS[1],
          badge: "AI Predictive Analysis",
          title: "Predict longevity & sillage before buying",
          description:
            "Stop blind-buying in the dark: our olfactory AI analyzes accords, notes, and concentration to estimate longevity, projection, and ideal season — explaining the exact role of every ingredient.",
          highlights: [
            "Predictions across 140k perfumes and custom formulas",
            "Note-by-note impact on longevity (+ / -)",
            "Complete wearing guide: seasons, Day/Night & value",
          ],
          cta: "Open AI Studio",
        },
        {
          ...SAAS_PILLARS[2],
          badge: "Private Personal Space",
          title: "Curate your Olfactory Wardrobe",
          description:
            "Organize your owned bottles, wishlist, and saved Oriental alternative comparisons in an encrypted personal vault synced across all your devices.",
          highlights: [
            "Structured collection (Favorite, Owned, Wishlist, Tested)",
            "Save your favorite olfactory comparisons",
            "Liquid Glass ambiance tailored to your signature family",
          ],
          cta: "Create my Wardrobe",
        },
      ]
    : SAAS_PILLARS;

  const workflowSteps = isEn
    ? [
        {
          step: "Step 01",
          title: "Pick a fragrance",
          detail:
            "Search an iconic scent (e.g., Althaïr, Aventus, Tobacco Vanille) or filter all 140,237 references by olfactory style.",
          icon: Search,
        },
        {
          step: "Step 02",
          title: "Filter Oriental alternatives",
          detail:
            "Target an Extrait de Parfum or Eau de Parfum, inspect shared notes, and compare Longevity & Sillage verdicts.",
          icon: Compass,
        },
        {
          step: "Step 03",
          title: "Verify with AI & save",
          detail:
            "Explore the skin evolution timeline, house story, and note-level impact, then save the bottle to your Wardrobe.",
          icon: Sparkles,
        },
      ]
    : WORKFLOW_STEPS;

  const familyCountMap = new Map(familyStats.map((f) => [f.olfactory_family, f]));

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

      {/* 3. LES 3 PILIERS DU SAAS — WHAT MIR'AT OUD DOES */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-2xl mb-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
            {isEn ? "Why Mir'at Oud" : "Pourquoi Mir'at Oud"}
          </p>
          <TextReveal as="h2" className="font-display mt-1 text-3xl sm:text-5xl font-medium text-white">
            {isEn
              ? "Olfactory intelligence unified in one platform"
              : "L'intelligence olfactive réunie dans un seul SaaS"}
          </TextReveal>
          <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
            {isEn
              ? "No more endless tabs and conflicting opinions: discover, compare, and validate every Oriental fragrance with verified data and transparent AI."
              : "Fini les dizaines d'onglets et les avis contradictoires : découvrez, comparez et validez chaque parfum oriental sur des données vérifiées et une intelligence artificielle transparente."}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {saasPillars.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <Reveal key={pillar.num} delay={idx * 0.08} className="h-full">
                <TiltSpotlightCard maxTilt={3.8} className="h-full rounded-[26px]">
                  <div className="neo-visual-card group flex h-full flex-col justify-between">
                {/* Top Editorial Visual with Soft Shadow Overlay */}
                <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pillar.image}
                    alt={pillar.imageAlt}
                    loading="lazy"
                    className="css-scroll-parallax h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                  />
                  {/* Subtle dark gradient shadow overlay preserving golden radiance */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090c14] via-[#090c14]/25 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.45)]"
                  />

                  {/* Floating Pillar Badge & Icon */}
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-300/40 bg-[#090c14]/65 text-amber-200 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <span className="rounded-full border border-white/15 bg-[#090c14]/65 px-3 py-1 font-display text-lg italic text-amber-200/90 backdrop-blur-xl">
                      {pillar.num}
                    </span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col justify-between gap-6 p-6 sm:p-7 pt-4">
                  <div className="space-y-3.5">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
                        {pillar.badge}
                      </span>
                      <h3 className="font-display mt-1 text-2xl sm:text-[26px] font-medium leading-tight text-white">
                        {pillar.title}
                      </h3>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-300">{pillar.description}</p>

                    <ul className="space-y-2 pt-1">
                      {pillar.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs text-slate-200">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-300 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={pillar.href}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 hover:text-amber-100 border-t border-white/[0.08] pt-4 transition-colors"
                  >
                    {pillar.cta}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>
                </TiltSpotlightCard>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* 4. COMMENT ÇA MARCHE (3 STEPS) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <Reveal>
          <GlassCard padding="lg" className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
                  {isEn ? "30-second journey" : "Parcours en 30 secondes"}
                </p>
                <TextReveal as="h2" className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
                  {isEn ? "How does Mir'at Oud work?" : "Comment fonctionne Mir'at Oud ?"}
                </TextReveal>
              </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              {isEn
                ? "Free catalog access • Free account for Wardrobe"
                : "Accès libre au catalogue • Compte gratuit pour la Garde-Robe"}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {workflowSteps.map((st, idx) => {
              const Icon = st.icon;
              return (
                <Reveal key={st.step} delay={idx * 0.08}>
                  <div className="glass-capsule h-full rounded-2xl p-5 space-y-3 transition-colors hover:border-amber-300/35">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-300">
                        {st.step}
                      </span>
                      <Icon className="h-4 w-4 text-amber-200/80" />
                    </div>
                    <h3 className="font-display text-2xl font-medium text-white">{st.title}</h3>
                    <p className="text-xs leading-relaxed text-slate-300">{st.detail}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
          </GlassCard>
        </Reveal>
      </section>

      {/* 5. EDITORIAL 5 OLFACTORY STYLES (Interactive Ambient Orbs Demo) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
              {isEn ? "Olfactory Architecture" : "Architecture Olfactive"}
            </p>
            <TextReveal as="h2" className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
              {isEn
                ? "Explore the 5 Olfactory Styles & Families"
                : "Explorez les 5 Styles & Familles Olfactives"}
            </TextReveal>
          </div>
          <p className="text-xs text-slate-400">
            {isEn
              ? "Hover a family to tint the Liquid Glass ambiance live."
              : "Survolez une famille pour teinter l'ambiance Liquid Glass en direct."}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {OLFACTORY_FAMILY_LIST.map((fam, idx) => {
            const stats = familyCountMap.get(fam.id);
            const isSelected = activeFamily === fam.id;
            return (
              <Reveal key={fam.id} delay={idx * 0.05} className="h-full">
                <TiltSpotlightCard
                  accentColor={`${fam.orbPrimary}44`}
                  maxTilt={4.5}
                  className="h-full rounded-[26px]"
                >
                  <Link
                    href={`/familles/${getFamilySlug(fam.id)}`}
                    onMouseEnter={() => setActiveFamily(fam.id)}
                    onFocus={() => setActiveFamily(fam.id)}
                    className={`neo-visual-card group relative flex h-full flex-col justify-between min-h-[340px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 ${
                      isSelected ? "ring-1 ring-amber-300/60" : ""
                    }`}
                  >
                {/* Full-bleed chiaroscuro macro elixir photography */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={fam.macroAsset}
                  alt={`${getFamilyLabel(fam, locale)} — Mir'at Oud`}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.07]"
                />
                {/* Balanced luxury shadow vignette for crisp legibility */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050406]/95 via-[#050406]/55 to-[#050406]/25"
                />

                {/* Top bar: subtle Mir'at Oud crest + Arabic family calligraphy */}
                <div className="relative z-10 flex items-center justify-between gap-2 p-4 pb-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-300/30 bg-[#050406]/65 backdrop-blur-md p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/brand/mirat-oud-medallion-256.webp?v=2"
                      alt="Mir'at Oud"
                      width={32}
                      height={32}
                      loading="lazy"
                      className="h-7 w-7 rounded-full object-contain"
                    />
                  </div>
                  <span
                    lang="ar"
                    dir="rtl"
                    className="font-arabic text-arabic-gold rounded-full border border-amber-300/20 bg-[#050406]/60 px-2.5 py-0.5 text-sm backdrop-blur-md"
                  >
                    {fam.arabicAccent}
                  </span>
                </div>

                {/* Bottom content block over chiaroscuro fade */}
                <div className="relative z-10 mt-auto p-5 pt-16">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/25 bg-[#050406]/70 p-1 backdrop-blur-md">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={fam.iconAsset}
                        alt={getFamilyHeroIngredient(fam, locale)}
                        width={32}
                        height={32}
                        loading="lazy"
                        className="h-7 w-7 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.85)]"
                      />
                    </div>
                    <h3 className="font-display text-xl font-medium text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                      {getFamilyLabel(fam, locale)}
                    </h3>
                  </div>

                  <p className="mt-2 text-[11px] font-medium text-amber-200/95">
                    {getFamilyTag(fam, locale)}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-200/85 line-clamp-2">
                    {getFamilyDescription(fam, locale)}
                  </p>

                  <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-200/90">
                      {stats
                        ? `${stats.perfume_count.toLocaleString(numLocale)} ${isEn ? "refs" : "réf."}`
                        : "—"}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-amber-200 group-hover:text-amber-100">
                      {isEn ? "Explore" : "Explorer"}{" "}
                      <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
                  </Link>
                </TiltSpotlightCard>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* 5B. EDITORIAL CAMPAIGN — POUR ELLE, MIXTE & POUR LUI */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
              <Sparkles className="h-3.5 w-3.5" />
              {isEn ? "A New Oriental Art de Vivre" : "Un Nouvel Art de Vivre Oriental"}
            </p>
            <TextReveal as="h2" className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
              {isEn ? "Oriental Signatures — " : "Signatures Orientales — "}
              <span className="italic text-gold-gradient">
                {isEn ? "For Her, Unisex & For Him" : "Pour Elle, Mixte & Pour Lui"}
              </span>
            </TextReveal>
          </div>
          <Link
            href="/explorer?oriental=true"
            className="luxury-btn-feedback inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-300/40 hover:text-amber-100"
          >
            {isEn ? "Browse all 7,887 Oriental fragrances" : "Voir les 7 887 fragrances orientales"}{" "}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card 1 — POUR ELLE */}
          <Reveal delay={0} className="h-full">
            <Link
              href="/explorer?gender=female&oriental=true"
              className="neo-visual-card group relative flex h-full flex-col justify-between min-h-[500px] sm:min-h-[560px] p-6 sm:p-7"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/editorial-femme-light.webp"
                alt="Mir'at Oud Pour Elle — Salon Haussmannien Crème et Or, vaporisation haute parfumerie"
                loading="lazy"
                className="css-scroll-parallax absolute inset-0 h-full w-full object-cover object-top transition-transform duration-1000 ease-out group-hover:scale-[1.04]"
              />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#050406]/95 via-[#050406]/65 to-transparent"
            />
            <div className="relative z-10 flex items-center justify-between">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-[#050406]/70 px-3 py-1.5 backdrop-blur-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/mirat-oud-medallion-256.webp?v=2"
                  alt="Emblème Mir'at Oud"
                  width={22}
                  height={22}
                  loading="lazy"
                  className="h-5 w-5 rounded-full object-contain"
                />
                <span className="text-[10px] font-semibold uppercase tracking-[0.20em] text-amber-200">
                  {isEn ? "For Her" : "Pour Elle"}
                </span>
              </div>
              <span
                lang="ar"
                dir="rtl"
                className="font-arabic text-arabic-gold rounded-full border border-amber-300/25 bg-[#050406]/65 px-2.5 py-0.5 text-lg backdrop-blur-md"
              >
                لَهَا
              </span>
            </div>

            <div className="relative z-10 mt-auto space-y-2.5">
              <h3 className="font-display text-3xl font-medium text-white leading-tight drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
                {isEn ? (
                  <>
                    Elegance &amp; <span className="italic text-gold-gradient">Velvety Trail</span>
                  </>
                ) : (
                  <>
                    Élégance &amp; <span className="italic text-gold-gradient">Sillage Velouté</span>
                  </>
                )}
              </h3>
              <p className="text-xs leading-relaxed text-slate-200/90">
                {isEn
                  ? "Taif rose, Madagascar vanilla, amber praline, and silky musks."
                  : "Rose de Taïf, vanille de Madagascar, praline ambrée et muscs soyeux."}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {(isEn ? ["Taif Rose", "Vanilla", "Amber", "Musk"] : ["Rose de Taïf", "Vanille", "Ambre", "Musc"]).map((note) => (
                  <span
                    key={note}
                    className="rounded-full border border-amber-300/25 bg-[#050406]/70 px-2.5 py-0.5 text-[10px] font-medium text-amber-100/95 backdrop-blur-md"
                  >
                    {note}
                  </span>
                ))}
              </div>
              <div className="pt-2 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200 group-hover:text-amber-100">
                {isEn ? "Explore For Her" : "Explorer Pour Elle"}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </div>
            </Link>
          </Reveal>

          {/* Card 2 — MIXTE / DUO */}
          <Reveal delay={0.09} className="h-full">
            <Link
              href="/explorer?gender=unisex&oriental=true"
              className="neo-visual-card group relative flex h-full flex-col justify-between min-h-[500px] sm:min-h-[560px] p-6 sm:p-7"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/editorial-duo-haussmann.webp"
                alt="Mir'at Oud Unisex"
                loading="lazy"
                className="css-scroll-parallax absolute inset-0 h-full w-full object-cover object-top transition-transform duration-1000 ease-out group-hover:scale-[1.04]"
              />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#050406]/95 via-[#050406]/65 to-transparent"
            />
            <div className="relative z-10 flex items-center justify-between">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-[#050406]/70 px-3 py-1.5 backdrop-blur-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/mirat-oud-medallion-256.webp?v=2"
                  alt="Mir'at Oud"
                  width={22}
                  height={22}
                  loading="lazy"
                  className="h-5 w-5 rounded-full object-contain"
                />
                <span className="text-[10px] font-semibold uppercase tracking-[0.20em] text-amber-200">
                  {isEn ? "Unisex Creations" : "Créations Mixtes"}
                </span>
              </div>
              <span
                lang="ar"
                dir="rtl"
                className="font-arabic text-arabic-gold rounded-full border border-amber-300/25 bg-[#050406]/65 px-2.5 py-0.5 text-lg backdrop-blur-md"
              >
                للجنسين
              </span>
            </div>

            <div className="relative z-10 mt-auto space-y-2.5">
              <h3 className="font-display text-3xl font-medium text-white leading-tight drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
                {isEn ? (
                  <>
                    Art de Vivre <span className="italic text-gold-gradient">Without Borders</span>
                  </>
                ) : (
                  <>
                    L&apos;Art de Vivre <span className="italic text-gold-gradient">Sans Frontière</span>
                  </>
                )}
              </h3>
              <p className="text-xs leading-relaxed text-slate-200/90">
                {isEn
                  ? "Shared niche extraits and elixirs — from golden saffron to royal agarwood."
                  : "Extraits de parfum et élixirs de niche partagés — du safran doré au bois d'oud royal."}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {(isEn ? ["Royal Oud", "Ambergris", "Tonka Bean", "Incense"] : ["Oud Royal", "Ambre Gris", "Fève Tonka", "Encens"]).map((note) => (
                  <span
                    key={note}
                    className="rounded-full border border-amber-300/25 bg-[#050406]/70 px-2.5 py-0.5 text-[10px] font-medium text-amber-100/95 backdrop-blur-md"
                  >
                    {note}
                  </span>
                ))}
              </div>
              <div className="pt-2 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200 group-hover:text-amber-100">
                {isEn ? "Explore Unisex" : "Explorer les Mixtes"}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </div>
            </Link>
          </Reveal>

          {/* Card 3 — POUR LUI */}
          <Reveal delay={0.18} className="h-full">
            <Link
              href="/explorer?gender=male&oriental=true"
              className="neo-visual-card group relative flex h-full flex-col justify-between min-h-[500px] sm:min-h-[560px] p-6 sm:p-7"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/editorial-homme-light.webp"
                alt="Mir'at Oud For Him"
                loading="lazy"
                className="css-scroll-parallax absolute inset-0 h-full w-full object-cover object-top transition-transform duration-1000 ease-out group-hover:scale-[1.04]"
              />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#050406]/95 via-[#050406]/65 to-transparent"
            />
            <div className="relative z-10 flex items-center justify-between">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-[#050406]/70 px-3 py-1.5 backdrop-blur-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/mirat-oud-medallion-256.webp?v=2"
                  alt="Mir'at Oud"
                  width={22}
                  height={22}
                  loading="lazy"
                  className="h-5 w-5 rounded-full object-contain"
                />
                <span className="text-[10px] font-semibold uppercase tracking-[0.20em] text-amber-200">
                  {isEn ? "For Him" : "Pour Lui"}
                </span>
              </div>
              <span
                lang="ar"
                dir="rtl"
                className="font-arabic text-arabic-gold rounded-full border border-amber-300/25 bg-[#050406]/65 px-2.5 py-0.5 text-lg backdrop-blur-md"
              >
                لَهُ
              </span>
            </div>

            <div className="relative z-10 mt-auto space-y-2.5">
              <h3 className="font-display text-3xl font-medium text-white leading-tight drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
                {isEn ? (
                  <>
                    Character &amp; <span className="italic text-gold-gradient">Agarwood</span>
                  </>
                ) : (
                  <>
                    Caractère &amp; <span className="italic text-gold-gradient">Bois d&apos;Oud</span>
                  </>
                )}
              </h3>
              <p className="text-xs leading-relaxed text-slate-200/90">
                {isEn
                  ? "Smoky oud, glowing saffron, warm cinnamon, and noble sandalwood."
                  : "Oud fumé, safran incandescent, cannelle épicée et bois de santal noble."}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {(isEn ? ["Agarwood", "Saffron", "Cinnamon", "Sandalwood"] : ["Bois d'Oud", "Safran", "Cannelle", "Santal"]).map((note) => (
                  <span
                    key={note}
                    className="rounded-full border border-amber-300/25 bg-[#050406]/70 px-2.5 py-0.5 text-[10px] font-medium text-amber-100/95 backdrop-blur-md"
                  >
                    {note}
                  </span>
                ))}
              </div>
              <div className="pt-2 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200 group-hover:text-amber-100">
                {isEn ? "Explore For Him" : "Explorer Pour Lui"}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </div>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* 6. LIVE CATALOG PREVIEW — FEATURED ORIENTAL GEMS + TOP HOUSES */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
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
