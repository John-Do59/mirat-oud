import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Globe2,
  HelpCircle,
  Sparkles,
  Star,
  Wind,
} from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import {
  getHousesMetadata,
  getOrientalHouses,
  searchPerfumes,
} from "@/lib/api";
import {
  FAMILY_SEO_LIST,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildHreflangAlternates,
  buildLocalizedUrl,
  extractTopAccordsFr,
  formatLongevityFr,
  getFamilyOgImage,
  getFamilySlug,
  safeJsonLd,
  slugifyBrand,
  unslugifyBrand,
} from "@/lib/seo";
import type { HouseMetadata, OlfactoryFamily, OrientalHouseSummary, PerfumeSummary } from "@/lib/types";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { PerfumeCard } from "@/components/glass/PerfumeCard";
import { getFamilyLabel, getFamilyTag, getOlfactoryTheme } from "@/lib/olfactory";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 18;

interface MaisonPageProps {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

interface ResolvedHouseData {
  slug: string;
  brandName: string;
  isOriental: boolean;
  orientalSummary: OrientalHouseSummary | null;
  houseMeta: HouseMetadata | null;
  total: number;
  items: PerfumeSummary[];
  page: number;
  totalPages: number;
  dominantFamily: OlfactoryFamily;
  dominantAccords: string[];
  avgLongevity: number | null;
  avgSillage: number | null;
  avgRating: number | null;
  otherHouses: OrientalHouseSummary[];
}

async function resolveHouse(
  slug: string,
  locale: AppLocale,
  rawPage?: string
): Promise<ResolvedHouseData | null> {
  const cleanSlug = decodeURIComponent(slug).trim().toLowerCase();
  if (!cleanSlug) return null;

  const parsedPage = Number.parseInt(rawPage || "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const offset = (page - 1) * PAGE_SIZE;

  const orientalHouses = await getOrientalHouses(100).catch(() => [] as OrientalHouseSummary[]);
  const matchedOriental =
    orientalHouses.find(
      (h) => slugifyBrand(h.brand) === cleanSlug || slugifyBrand(h.brand_normalized) === cleanSlug
    ) ?? null;

  const queryBrand = matchedOriental ? matchedOriental.brand : unslugifyBrand(cleanSlug);

  const [searchRes, metaList] = await Promise.all([
    searchPerfumes({
      brand: queryBrand,
      sort_by: "popularity",
      limit: PAGE_SIZE,
      offset,
    }).catch(() => null),
    getHousesMetadata({ q: queryBrand, limit: 8 }),
  ]);

  if (!searchRes || searchRes.total === 0) {
    return null;
  }

  const exactItem =
    searchRes.items.find((item) => slugifyBrand(item.brand) === cleanSlug) ?? searchRes.items[0];
  const brandName = matchedOriental?.brand || exactItem?.brand || queryBrand;

  const houseMeta =
    metaList.find(
      (m) =>
        slugifyBrand(m.house_name) === cleanSlug ||
        slugifyBrand(m.brand_normalized) === cleanSlug ||
        m.house_id.toLowerCase() === cleanSlug
    ) ??
    metaList[0] ??
    null;

  const famCounts = new Map<OlfactoryFamily, number>();
  let lonSum = 0;
  let lonN = 0;
  let silSum = 0;
  let silN = 0;
  let ratSum = 0;
  let ratN = 0;

  for (const item of searchRes.items) {
    famCounts.set(item.olfactory_family, (famCounts.get(item.olfactory_family) ?? 0) + 1);
    if (item.longevity_score !== null) {
      lonSum += item.longevity_score;
      lonN += 1;
    }
    if (item.sillage_score !== null) {
      silSum += item.sillage_score;
      silN += 1;
    }
    if (item.rating_score !== null) {
      ratSum += item.rating_score;
      ratN += 1;
    }
  }

  const dominantFamily: OlfactoryFamily =
    Array.from(famCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "amber_oriental";

  const avgLongevity = matchedOriental?.avg_longevity ?? (lonN > 0 ? lonSum / lonN : null);
  const avgSillage = matchedOriental?.avg_sillage ?? (silN > 0 ? silSum / silN : null);
  const avgRating = matchedOriental?.avg_rating ?? (ratN > 0 ? ratSum / ratN : null);
  const total = matchedOriental?.perfume_count ?? searchRes.total;
  const totalPages = Math.max(1, Math.ceil(searchRes.total / PAGE_SIZE));
  const isOriental = Boolean(matchedOriental || exactItem?.is_oriental_house);

  return {
    slug: slugifyBrand(brandName),
    brandName,
    isOriental,
    orientalSummary: matchedOriental,
    houseMeta,
    total,
    items: searchRes.items,
    page,
    totalPages,
    dominantFamily,
    dominantAccords: extractTopAccordsFr(searchRes.items, 6, locale),
    avgLongevity,
    avgSillage,
    avgRating,
    otherHouses: orientalHouses
      .filter((h) => slugifyBrand(h.brand) !== slugifyBrand(brandName))
      .slice(0, 8),
  };
}

export async function generateMetadata({ params, searchParams }: MaisonPageProps): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  const isEn = locale === "en";
  const { page } = await searchParams;
  const data = await resolveHouse(slug, locale, page);

  if (!data) {
    return {
      title: isEn ? "House not found" : "Maison introuvable",
      robots: { index: false, follow: false },
    };
  }

  const numLocale = isEn ? "en-US" : "fr-FR";
  const accordsPreview = data.dominantAccords.slice(0, 3).join(", ");
  const pageSuffix = data.page > 1 ? ` — Page ${data.page}` : "";
  const title = isEn
    ? `${data.brandName}: ${data.total.toLocaleString(numLocale)} Perfumes, Notes & Oriental Alternatives${pageSuffix}`
    : `${data.brandName} : ${data.total.toLocaleString(numLocale)} Parfums, Notes & Alternatives Orientales${pageSuffix}`;
  const description = isEn
    ? `Explore ${data.total.toLocaleString(numLocale)} fragrances by ${data.brandName}${
        accordsPreview ? ` (${accordsPreview} accords)` : ""
      }: olfactory pyramids, average longevity, sillage, and closest Oriental alternatives (dupes) on Mir'at Oud.`
    : `Explorez ${data.total.toLocaleString(numLocale)} parfums de la maison ${data.brandName}${
        accordsPreview ? ` (accords ${accordsPreview})` : ""
      } : pyramides olfactives, tenue moyenne, sillage et meilleures alternatives orientales (dupes) sur Mir'at Oud.`;

  const basePath =
    data.page > 1 ? `/maisons/${data.slug}?page=${data.page}` : `/maisons/${data.slug}`;
  const ogImage = getFamilyOgImage(data.dominantFamily);

  return {
    title,
    description,
    alternates: buildHreflangAlternates(basePath, locale),
    openGraph: {
      type: "website",
      locale: isEn ? "en_US" : "fr_FR",
      url: buildLocalizedUrl(basePath, locale),
      title,
      description,
      images: [
        {
          url: ogImage,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
          type: "image/jpeg",
          alt: isEn ? `${data.brandName} Perfumes — Mir'at Oud` : `Parfums ${data.brandName} — Mir'at Oud`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function MaisonDetailPage({ params, searchParams }: MaisonPageProps) {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  setRequestLocale(locale);
  const isEn = locale === "en";
  const numLocale = isEn ? "en-US" : "fr-FR";

  const { page } = await searchParams;
  const data = await resolveHouse(slug, locale, page);

  if (!data) {
    notFound();
  }

  const theme = getOlfactoryTheme(data.dominantFamily);
  const familyLabel = getFamilyLabel(theme, locale);
  const dominantFamilySlug = getFamilySlug(data.dominantFamily);
  const flagshipNames = data.items.slice(0, 4).map((p) => p.name);
  const accordsText =
    data.dominantAccords.length > 0
      ? data.dominantAccords.join(", ")
      : getFamilyTag(theme, locale);

  const faqs = isEn
    ? [
        {
          question: `What is the average longevity of ${data.brandName} perfumes?`,
          answer: `Across the ${data.total.toLocaleString(numLocale)} ${data.brandName} fragrances indexed on Mir'at Oud, observed longevity is ${formatLongevityFr(
            data.avgLongevity,
            "en"
          )}${
            data.avgSillage !== null
              ? `, with an average sillage of ${data.avgSillage.toFixed(1)}/4`
              : ""
          }. Eau de Parfum Intense, Extrait, and oud-, amber-, or vanilla-rich compositions typically deliver the highest staying power on skin.`,
        },
        {
          question: `What are the most popular perfumes and best alternatives from ${data.brandName}?`,
          answer: `${
            flagshipNames.length > 0
              ? `Standout releases from ${data.brandName} include ${flagshipNames.join(", ")}. `
              : ""
          }Every perfume page on Mir'at Oud compares the full olfactory pyramid (top, heart, and base notes) to surface the closest Oriental alternatives with longevity deltas and estimated savings.`,
        },
        {
          question: `What are the signature notes and olfactory families of ${data.brandName}?`,
          answer: `The ${data.brandName} catalog centers primarily on the ${familyLabel} family and recurring accords such as ${accordsText}. ${
            data.houseMeta?.country
              ? `Originating from ${data.houseMeta.country}${
                  data.houseMeta.founded_year ? ` (founded in ${data.houseMeta.founded_year})` : ""
                }, the house `
              : "The house "
          }offers creations well suited for both standalone wear and Oriental layering.`,
        },
      ]
    : [
        {
          question: `Quelle est la tenue moyenne des parfums ${data.brandName} ?`,
          answer: `D'après l'analyse des ${data.total.toLocaleString(numLocale)} références ${data.brandName} indexées sur Mir'at Oud, la tenue moyenne observée est ${formatLongevityFr(
            data.avgLongevity,
            "fr"
          )}${
            data.avgSillage !== null
              ? `, avec un sillage moyen de ${data.avgSillage.toFixed(1)}/4`
              : ""
          }. Les compositions concentrées en Eau de Parfum Intense, Extrait ou riches en bois d'oud, ambre et vanille offrent généralement la persistance la plus élevée sur peau.`,
        },
        {
          question: `Quels sont les parfums les plus populaires et les meilleures alternatives de ${data.brandName} ?`,
          answer: `${
            flagshipNames.length > 0
              ? `Parmi les créations les plus recherchées de ${data.brandName} figurent ${flagshipNames.join(", ")}. `
              : ""
          }Chaque fiche parfum sur Mir'at Oud compare automatiquement la pyramide complète (notes de tête, cœur et fond) afin d'identifier les alternatives orientales les plus proches en ADN olfactif, avec écart de tenue, de sillage et d'économie estimée.`,
        },
        {
          question: `Quelles sont les notes et familles olfactives signatures de la maison ${data.brandName} ?`,
          answer: `Le répertoire de ${data.brandName} se distingue principalement autour de la famille ${familyLabel} et des accords suivants : ${accordsText}. ${
            data.houseMeta?.country
              ? `Originaire de ${data.houseMeta.country}${
                  data.houseMeta.founded_year ? ` (fondée en ${data.houseMeta.founded_year})` : ""
                }, la maison `
              : "La maison "
          }propose des créations adaptées aussi bien au port quotidien qu'au layering oriental.`,
        },
      ];

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: isEn ? "Home" : "Accueil", path: "/" },
      { name: isEn ? "Explore" : "Explorer", path: "/explorer" },
      { name: data.brandName, path: `/maisons/${data.slug}` },
    ],
    locale
  );
  const faqJsonLd = buildFaqJsonLd(faqs);

  return (
    <div className="relative">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }}
      />

      <AmbientOrbs family={data.dominantFamily} />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 pb-20 space-y-8">
        {/* Breadcrumb */}
        <nav
          aria-label={isEn ? "Breadcrumb" : "Fil d'Ariane"}
          className="flex flex-wrap items-center gap-2 text-xs text-slate-400"
        >
          <Link href="/" className="hover:text-amber-200 transition-colors">
            {isEn ? "Home" : "Accueil"}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/explorer" className="hover:text-amber-200 transition-colors">
            {isEn ? "Explore" : "Explorer"}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-amber-200 font-medium">{data.brandName}</span>
        </nav>

        {/* Editorial Hero Card (150-250 words anti-thin-content) */}
        <GlassCard padding="lg" className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {data.isOriental && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200">
                <Sparkles className="h-3.5 w-3.5" />
                {isEn ? "Oriental House" : "Maison Orientale"}
              </span>
            )}
            {data.houseMeta?.country && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-slate-200">
                <Globe2 className="h-3.5 w-3.5 text-amber-300" />
                {data.houseMeta.country}
                {data.houseMeta.founded_year
                  ? isEn
                    ? ` • Since ${data.houseMeta.founded_year}`
                    : ` • Depuis ${data.houseMeta.founded_year}`
                  : ""}
              </span>
            )}
            <Link
              href={`/familles/${dominantFamilySlug}`}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: theme.badgeBg,
                border: `1px solid ${theme.badgeBorder}`,
                color: theme.badgeText,
              }}
            >
              {isEn ? `Dominant family: ${familyLabel}` : `Famille dominante : ${familyLabel}`}
            </Link>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-4xl sm:text-5xl font-medium leading-tight text-white">
              {data.brandName} —{" "}
              <span className="italic text-gold-gradient">
                {isEn ? "Perfumes & Alternatives" : "Parfums & Alternatives"}
              </span>
            </h1>

            <div className="space-y-3 text-sm leading-relaxed text-slate-300 max-w-4xl">
              {isEn ? (
                <>
                  <p>
                    Explore the complete olfactory universe of{" "}
                    <strong className="text-white">{data.brandName}</strong> across{" "}
                    <strong className="text-white">
                      {data.total.toLocaleString(numLocale)} indexed fragrances
                    </strong>{" "}
                    on Mir&apos;at Oud. {data.houseMeta?.portrait ? `${data.houseMeta.portrait} ` : ""}
                    {data.isOriental
                      ? `Celebrated across Middle Eastern perfumery for generous concentrations and expressive trails, ${data.brandName} shines particularly in the ${familyLabel} register.`
                      : `A major name in the global catalog, ${data.brandName} occupies a flagship position in the ${familyLabel} family and inspires numerous Oriental alternatives analyzed by our olfactory matching engine.`}
                  </p>
                  <p>
                    The most recurring accords across the{" "}
                    <strong className="text-white">{data.brandName}</strong> lineup are{" "}
                    <strong className="text-amber-200">{accordsText}</strong>. On average, the
                    house&apos;s creations achieve{" "}
                    <strong className="text-white">{formatLongevityFr(data.avgLongevity, "en")}</strong>{" "}
                    longevity
                    {data.avgRating !== null
                      ? ` and a community rating of ${data.avgRating.toFixed(2)}/5`
                      : ""}
                    .{" "}
                    {flagshipNames.length > 0
                      ? `Signature bottles to discover first include ${flagshipNames.join(", ")}. `
                      : ""}
                    Select any fragrance below to inspect its full note pyramid, PubChem aromatic
                    molecules, seasonal profile, and AI-ranked Oriental alternatives.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Découvrez l&apos;univers olfactif complet de{" "}
                    <strong className="text-white">{data.brandName}</strong> à travers{" "}
                    <strong className="text-white">
                      {data.total.toLocaleString(numLocale)} créations référencées
                    </strong>{" "}
                    sur Mir&apos;at Oud. {data.houseMeta?.portrait ? `${data.houseMeta.portrait} ` : ""}
                    {data.isOriental
                      ? `Reconnue sur la scène de la parfumerie orientale pour son savoir-faire autour des concentrations généreuses et des sillages travaillés, ${data.brandName} se distingue particulièrement dans le registre ${familyLabel}.`
                      : `Référence incontournable du catalogue international, la maison ${data.brandName} occupe une place majeure dans la famille ${familyLabel} et inspire de nombreuses alternatives orientales analysées par notre moteur d'affinité.`}
                  </p>
                  <p>
                    Les accords les plus récurrents au sein du catalogue{" "}
                    <strong className="text-white">{data.brandName}</strong> sont{" "}
                    <strong className="text-amber-200">{accordsText}</strong>. En moyenne, les
                    compositions de la maison affichent une tenue{" "}
                    <strong className="text-white">{formatLongevityFr(data.avgLongevity, "fr")}</strong>
                    {data.avgRating !== null
                      ? ` et une appréciation communautaire moyenne de ${data.avgRating.toFixed(2)}/5`
                      : ""}
                    .{" "}
                    {flagshipNames.length > 0
                      ? `Parmi les flacons incontournables à explorer en priorité : ${flagshipNames.join(", ")}. `
                      : ""}
                    Cliquez sur n&apos;importe quelle fragrance ci-dessous pour consulter sa pyramide
                    complète, ses molécules aromatiques PubChem, son profil saisonnier et ses
                    meilleures alternatives orientales classées par IA.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* KPI Strip */}
          <div className="tabular-nums grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="glass-capsule rounded-2xl p-3.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">
                {isEn ? "Catalog" : "Catalogue"}
              </p>
              <p className="mt-1 text-2xl font-semibold text-white">
                {data.total.toLocaleString(numLocale)}
              </p>
              <p className="text-[11px] text-slate-400">
                {isEn ? "analyzed fragrances" : "fragrances analysées"}
              </p>
            </div>
            <div className="glass-capsule rounded-2xl p-3.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Star className="h-3 w-3 text-amber-300" /> {isEn ? "Avg rating" : "Note moyenne"}
              </p>
              <p className="mt-1 text-2xl font-semibold text-amber-200">
                {data.avgRating !== null ? `${data.avgRating.toFixed(2)}/5` : "—"}
              </p>
              <p className="text-[11px] text-slate-400">
                {isEn ? "community reviews" : "avis communauté"}
              </p>
            </div>
            <div className="glass-capsule rounded-2xl p-3.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Clock className="h-3 w-3 text-amber-300" />{" "}
                {isEn ? "Avg longevity" : "Tenue moyenne"}
              </p>
              <p className="mt-1 text-2xl font-semibold text-white">
                {data.avgLongevity !== null ? `${data.avgLongevity.toFixed(2)}/5` : "—"}
              </p>
              <p className="text-[11px] text-slate-400">
                {isEn ? "skin persistence" : "persistance sur peau"}
              </p>
            </div>
            <div className="glass-capsule rounded-2xl p-3.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Wind className="h-3 w-3 text-sky-300" /> {isEn ? "Avg sillage" : "Sillage moyen"}
              </p>
              <p className="mt-1 text-2xl font-semibold text-white">
                {data.avgSillage !== null ? `${data.avgSillage.toFixed(2)}/4` : "—"}
              </p>
              <p className="text-[11px] text-slate-400">
                {isEn ? "measured projection" : "projection mesurée"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              href={`/explorer?brand=${encodeURIComponent(data.brandName)}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/45 bg-amber-400/15 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 transition-colors"
            >
              <Compass className="h-3.5 w-3.5" />
              {isEn
                ? `Filter ${data.brandName} in Explorer`
                : `Filtrer ${data.brandName} dans l'Explorateur`}
            </Link>
            <Link
              href={`/familles/${dominantFamilySlug}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-300/40 hover:text-amber-100 transition-colors"
            >
              {isEn ? `Explore ${familyLabel} family →` : `Explorer la famille ${familyLabel} →`}
            </Link>
          </div>
        </GlassCard>

        {/* Paginated Perfume Grid */}
        <section aria-labelledby="house-catalog-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="house-catalog-heading"
                className="font-display text-2xl sm:text-3xl font-medium text-white"
              >
                {isEn ? `${data.brandName} Fragrances` : `Fragrances ${data.brandName}`}
              </h2>
              <p className="text-xs text-slate-400">
                {isEn
                  ? `Page ${data.page} of ${data.totalPages} • Sorted by popularity`
                  : `Page ${data.page} sur ${data.totalPages} • Classées par popularité`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.items.map((perfume) => (
              <PerfumeCard key={perfume.perfume_id} perfume={perfume} locale={locale} />
            ))}
          </div>

          {/* Native SSR Pagination */}
          {data.totalPages > 1 && (
            <nav
              aria-label={isEn ? "House catalog pagination" : "Pagination du catalogue de la maison"}
              className="flex items-center justify-center gap-3 pt-4"
            >
              {data.page > 1 ? (
                <Link
                  href={
                    data.page === 2
                      ? `/maisons/${data.slug}`
                      : `/maisons/${data.slug}?page=${data.page - 1}`
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-300/45 hover:text-amber-100 transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                  {isEn ? "Previous" : "Précédent"}
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.02] px-4 py-2 text-xs text-slate-500">
                  <ChevronLeft className="h-4 w-4" />
                  {isEn ? "Previous" : "Précédent"}
                </span>
              )}

              <span className="tabular-nums text-xs font-medium text-slate-300">
                Page {data.page} / {data.totalPages}
              </span>

              {data.page < data.totalPages ? (
                <Link
                  href={`/maisons/${data.slug}?page=${data.page + 1}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 transition-colors"
                >
                  {isEn ? "Next" : "Suivant"}
                  <ChevronRight className="h-4 w-4" />
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.02] px-4 py-2 text-xs text-slate-500">
                  {isEn ? "Next" : "Suivant"}
                  <ChevronRight className="h-4 w-4" />
                </span>
              )}
            </nav>
          )}
        </section>

        {/* Dynamic FAQ Section (Zero client JS, native <details>) */}
        <GlassCard padding="lg" className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-amber-300/90">
            <HelpCircle className="h-4 w-4" />
            {isEn ? `Frequently Asked Questions — ${data.brandName}` : `Questions Fréquentes — ${data.brandName}`}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-white">
            {isEn ? `Everything about ${data.brandName} perfumes` : `Tout savoir sur les parfums ${data.brandName}`}
          </h2>
          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <details
                key={faq.question}
                open={idx === 0}
                className="group glass-capsule rounded-2xl p-4"
              >
                <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-semibold text-white">
                  <span>{faq.question}</span>
                  <span className="text-amber-300 text-xs group-open:rotate-180 transition-transform">
                    ▾
                  </span>
                </summary>
                <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-300">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </GlassCard>

        {/* Internal SEO Mesh: Other Oriental Houses & Olfactory Families */}
        <GlassCard padding="md" className="space-y-4">
          {data.otherHouses.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/85">
                {isEn ? "Other Oriental houses to explore" : "Autres maisons orientales à découvrir"}
              </p>
              <div className="flex flex-wrap gap-2">
                {data.otherHouses.map((house) => (
                  <Link
                    key={house.brand}
                    href={`/maisons/${slugifyBrand(house.brand)}`}
                    className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-200 hover:border-amber-300/45 hover:text-amber-100 transition-colors"
                  >
                    {house.brand} ({house.perfume_count})
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-white/10 pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              {isEn ? "Explore by olfactory family" : "Explorer par famille olfactive"}
            </p>
            <div className="flex flex-wrap gap-2">
              {FAMILY_SEO_LIST.map((fam) => (
                <Link
                  key={fam.id}
                  href={`/familles/${fam.slug}`}
                  className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-200 hover:border-amber-300/45 hover:text-amber-100 transition-colors"
                >
                  {isEn ? fam.labelEn : fam.labelFr}
                </Link>
              ))}
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
