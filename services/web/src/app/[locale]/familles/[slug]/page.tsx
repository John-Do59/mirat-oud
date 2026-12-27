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
  HelpCircle,
  Sparkles,
  Wind,
} from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { getFamilyDistribution, searchPerfumes } from "@/lib/api";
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
  getFamilySeoBySlug,
  safeJsonLd,
  slugifyBrand,
} from "@/lib/seo";
import { getFamilyHeroIngredient, getFamilyTag, getOlfactoryTheme } from "@/lib/olfactory";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { PerfumeCard } from "@/components/glass/PerfumeCard";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 18;

interface FamillePageProps {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

async function loadFamilyData(slug: string, locale: AppLocale, rawPage?: string) {
  const familySeo = getFamilySeoBySlug(slug);
  if (!familySeo) return null;

  const parsedPage = Number.parseInt(rawPage || "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const offset = (page - 1) * PAGE_SIZE;

  const [familiesStats, catalogRes, orientalRes] = await Promise.all([
    getFamilyDistribution().catch(() => []),
    searchPerfumes({
      olfactory_family: familySeo.id,
      sort_by: "popularity",
      limit: PAGE_SIZE,
      offset,
    }).catch(() => ({
      query: null,
      total: 0,
      limit: PAGE_SIZE,
      offset,
      items: [],
    })),
    searchPerfumes({
      olfactory_family: familySeo.id,
      is_oriental_house: true,
      sort_by: "popularity",
      limit: 6,
      offset: 0,
    }).catch(() => ({
      query: null,
      total: 0,
      limit: 6,
      offset: 0,
      items: [],
    })),
  ]);

  const stat = familiesStats.find((f) => f.olfactory_family === familySeo.id) ?? null;
  const total = stat?.perfume_count ?? catalogRes.total;
  const orientalCount = stat?.oriental_count ?? orientalRes.total;
  const totalPages = Math.max(1, Math.ceil((catalogRes.total || total) / PAGE_SIZE));

  return {
    familySeo,
    theme: getOlfactoryTheme(familySeo.id),
    stat,
    total,
    orientalCount,
    items: catalogRes.items,
    orientalTop: orientalRes.items,
    page,
    totalPages,
    dominantAccords: extractTopAccordsFr(catalogRes.items, 6, locale),
  };
}

export async function generateMetadata({
  params,
  searchParams,
}: FamillePageProps): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  const isEn = locale === "en";
  const numLocale = isEn ? "en-US" : "fr-FR";
  const { page } = await searchParams;
  const data = await loadFamilyData(slug, locale, page);

  if (!data) {
    return {
      title: isEn ? "Olfactory family not found" : "Famille olfactive introuvable",
      robots: { index: false, follow: false },
    };
  }

  const label = isEn ? data.familySeo.labelEn : data.familySeo.labelFr;
  const headline = isEn ? data.familySeo.headlineEn : data.familySeo.headline;
  const sigNotes = isEn ? data.familySeo.signatureNotesEn : data.familySeo.signatureNotes;
  const pageSuffix = data.page > 1 ? ` — Page ${data.page}` : "";

  const title = isEn
    ? `${headline}: ${data.total.toLocaleString(numLocale)} Fragrances & Oriental Alternatives${pageSuffix}`
    : `${headline} : ${data.total.toLocaleString(numLocale)} Fragrances & Alternatives Orientales${pageSuffix}`;
  const description = isEn
    ? `Explore ${data.total.toLocaleString(numLocale)} ${label} perfumes (including ${data.orientalCount.toLocaleString(numLocale)} Middle Eastern house creations): signature notes (${sigNotes.slice(0, 4).join(", ")}), average longevity, wearing advice, and top Oriental alternatives.`
    : `Explorez ${data.total.toLocaleString(numLocale)} parfums ${label} (dont ${data.orientalCount.toLocaleString(numLocale)} créations de maisons orientales) : notes phares (${sigNotes.slice(0, 4).join(", ")}), tenue moyenne, conseils de saison et meilleures alternatives orientales.`;

  const basePath =
    data.page > 1
      ? `/familles/${data.familySeo.slug}?page=${data.page}`
      : `/familles/${data.familySeo.slug}`;
  const ogImage = getFamilyOgImage(data.familySeo.id);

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
          alt: `${headline} — Mir'at Oud`,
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

export default async function FamilleDetailPage({ params, searchParams }: FamillePageProps) {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  setRequestLocale(locale);
  const isEn = locale === "en";
  const numLocale = isEn ? "en-US" : "fr-FR";

  const { page } = await searchParams;
  const data = await loadFamilyData(slug, locale, page);

  if (!data) {
    notFound();
  }

  const { familySeo, theme, stat } = data;
  const label = isEn ? familySeo.labelEn : familySeo.labelFr;
  const headline = isEn ? familySeo.headlineEn : familySeo.headline;
  const positioning = isEn ? familySeo.positioningEn : familySeo.positioning;
  const wearingAdvice = isEn ? familySeo.wearingAdviceEn : familySeo.wearingAdvice;
  const layeringTip = isEn ? familySeo.layeringTipEn : familySeo.layeringTip;
  const sigNotes = isEn ? familySeo.signatureNotesEn : familySeo.signatureNotes;

  const orientalHighlights = data.orientalTop.slice(0, 4).map((p) => `${p.name} (${p.brand})`);
  const accordsText =
    data.dominantAccords.length > 0 ? data.dominantAccords.join(", ") : sigNotes.join(", ");

  const faqs = isEn
    ? [
        {
          question: `What longevity and sillage can I expect from a ${label} perfume?`,
          answer: `Across ${data.total.toLocaleString(numLocale)} ${label} fragrances analyzed in Mir'at Oud, average longevity is ${formatLongevityFr(
            stat?.avg_longevity,
            "en"
          )}${
            stat?.avg_sillage !== null && stat?.avg_sillage !== undefined
              ? ` with an average sillage of ${stat.avg_sillage.toFixed(2)}/4`
              : ""
          }. ${wearingAdvice}`,
        },
        {
          question: `What are the best Oriental creations and alternatives in the ${label} family?`,
          answer: `Mir'at Oud indexes ${data.orientalCount.toLocaleString(numLocale)} Middle Eastern house creations in the ${label} family.${
            orientalHighlights.length > 0
              ? ` Popular signatures include ${orientalHighlights.join(", ")}.`
              : ""
          } Each perfume page surfaces shared notes, longevity deltas, and the closest Oriental alternatives.`,
        },
        {
          question: `Which notes define the ${label} family and how should you layer it?`,
          answer: `Emblematic ingredients include ${sigNotes.join(", ")} (recurring accords: ${accordsText}). ${layeringTip}`,
        },
      ]
    : [
        {
          question: `Quelle tenue et quel sillage attendre d'un parfum ${label} ?`,
          answer: `Sur les ${data.total.toLocaleString(numLocale)} parfums ${label} analysés dans Mir'at Oud, la tenue moyenne mesurée est ${formatLongevityFr(
            stat?.avg_longevity,
            "fr"
          )}${
            stat?.avg_sillage !== null && stat?.avg_sillage !== undefined
              ? ` avec un sillage moyen de ${stat.avg_sillage.toFixed(2)}/4`
              : ""
          }. ${wearingAdvice}`,
        },
        {
          question: `Quelles sont les meilleures créations et alternatives orientales dans la famille ${label} ?`,
          answer: `Mir'at Oud recense ${data.orientalCount.toLocaleString(numLocale)} créations de maisons orientales dans la famille ${label}.${
            orientalHighlights.length > 0
              ? ` Parmi les signatures les plus populaires figurent ${orientalHighlights.join(", ")}.`
              : ""
          } Chaque fiche présente les notes communes, l'écart de tenue et les alternatives orientales les plus fidèles.`,
        },
        {
          question: `Quelles notes dominent la famille ${label} et comment la porter en layering ?`,
          answer: `Les ingrédients emblématiques de cette famille sont ${sigNotes.join(", ")} (accords récurrents : ${accordsText}). ${layeringTip}`,
        },
      ];

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: isEn ? "Home" : "Accueil", path: "/" },
      { name: isEn ? "Explore" : "Explorer", path: "/explorer" },
      { name: label, path: `/familles/${familySeo.slug}` },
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

      <AmbientOrbs family={familySeo.id} />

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
          <span className="text-amber-200 font-medium">{label}</span>
        </nav>

        {/* Editorial Hero Card */}
        <GlassCard padding="lg" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  lang="ar"
                  dir="rtl"
                  className="font-arabic text-arabic-gold text-2xl leading-none"
                >
                  {theme.arabicAccent}
                </span>
                <span
                  className="rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]"
                  style={{
                    backgroundColor: theme.badgeBg,
                    border: `1px solid ${theme.badgeBorder}`,
                    color: theme.badgeText,
                  }}
                >
                  {getFamilyTag(theme, locale)}
                </span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl font-medium leading-tight text-white">
                {headline}
              </h1>

              <div className="space-y-3 text-sm leading-relaxed text-slate-300">
                {isEn ? (
                  <>
                    <p>
                      {positioning} On Mir&apos;at Oud, this family brings together{" "}
                      <strong className="text-white">
                        {data.total.toLocaleString(numLocale)} fragrances
                      </strong>
                      , including{" "}
                      <strong className="text-amber-200">
                        {data.orientalCount.toLocaleString(numLocale)} Middle Eastern house creations
                      </strong>{" "}
                      (Lattafa, Armaf, Rasasi, Afnan, Al Haramain, French Avenue…).
                    </p>
                    <p>
                      {wearingAdvice} The most recurring notes and accords in this register are{" "}
                      <strong className="text-white">{accordsText}</strong>. {layeringTip}
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      {positioning} Sur Mir&apos;at Oud, cette famille regroupe{" "}
                      <strong className="text-white">
                        {data.total.toLocaleString(numLocale)} fragrances
                      </strong>
                      , dont{" "}
                      <strong className="text-amber-200">
                        {data.orientalCount.toLocaleString(numLocale)} créations de maisons
                        orientales
                      </strong>{" "}
                      (Lattafa, Armaf, Rasasi, Afnan, Al Haramain, French Avenue…).
                    </p>
                    <p>
                      {wearingAdvice} Les notes et accords qui reviennent le plus souvent dans ce
                      registre sont <strong className="text-white">{accordsText}</strong>.{" "}
                      {layeringTip}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="lg:col-span-4">
              <div className="neo-visual-card relative overflow-hidden rounded-3xl border border-amber-300/25 aspect-[4/3]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={theme.macroAsset}
                  alt={`${label} — ${getFamilyHeroIngredient(theme, locale)}`}
                  width={640}
                  height={480}
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07090F]/85 via-transparent to-transparent"
                />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-amber-100">
                  <span className="font-semibold">{getFamilyHeroIngredient(theme, locale)}</span>
                  <span className="tabular-nums text-[11px] text-slate-200">
                    {data.total.toLocaleString(numLocale)} {isEn ? "refs" : "réf."}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="tabular-nums grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="glass-capsule rounded-2xl p-3.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Fragrances</p>
              <p className="mt-1 text-2xl font-semibold text-white">
                {data.total.toLocaleString(numLocale)}
              </p>
              <p className="text-[11px] text-slate-400">
                {isEn ? "in catalog" : "dans le catalogue"}
              </p>
            </div>
            <div className="glass-capsule rounded-2xl p-3.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-amber-300" /> {isEn ? "Oriental" : "Orientaux"}
              </p>
              <p className="mt-1 text-2xl font-semibold text-amber-200">
                {data.orientalCount.toLocaleString(numLocale)}
              </p>
              <p className="text-[11px] text-slate-400">
                {isEn ? "Gulf houses" : "maisons du Golfe"}
              </p>
            </div>
            <div className="glass-capsule rounded-2xl p-3.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Clock className="h-3 w-3 text-amber-300" />{" "}
                {isEn ? "Avg longevity" : "Tenue moyenne"}
              </p>
              <p className="mt-1 text-2xl font-semibold text-white">
                {stat?.avg_longevity ? `${stat.avg_longevity.toFixed(2)}/5` : "—"}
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
                {stat?.avg_sillage ? `${stat.avg_sillage.toFixed(2)}/4` : "—"}
              </p>
              <p className="text-[11px] text-slate-400">
                {isEn ? "average projection" : "projection moyenne"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/explorer?family=${familySeo.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/45 bg-amber-400/15 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 transition-colors"
            >
              <Compass className="h-3.5 w-3.5" />
              {isEn ? `Filter ${label} in Explorer` : `Filtrer ${label} dans l'Explorateur`}
            </Link>
            <Link
              href={`/explorer?family=${familySeo.id}&oriental=true`}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-300/40 hover:text-amber-100 transition-colors"
            >
              {isEn ? "Oriental houses only →" : "Uniquement les maisons orientales →"}
            </Link>
          </div>
        </GlassCard>

        {/* Oriental Signatures Spotlight */}
        {data.orientalTop.length > 0 && (
          <GlassCard padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-medium text-white">
                {isEn
                  ? `Flagship Oriental Signatures — ${label}`
                  : `Signatures orientales phares — ${label}`}
              </h2>
              <span className="text-xs text-amber-200/90">
                {isEn ? "Gulf Houses" : "Maisons du Golfe"}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.orientalTop.map((item) => (
                <div
                  key={item.perfume_id}
                  className="glass-capsule rounded-2xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/maisons/${slugifyBrand(item.brand)}`}
                      className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300/90 hover:text-amber-200 block truncate"
                    >
                      {item.brand}
                    </Link>
                    <Link
                      href={`/parfum/${item.perfume_id}`}
                      className="font-display text-lg font-medium text-white hover:text-amber-100 block truncate"
                    >
                      {item.name}
                    </Link>
                  </div>
                  <Link
                    href={`/parfum/${item.perfume_id}`}
                    className="shrink-0 rounded-full border border-amber-300/35 bg-amber-400/12 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-400/25"
                  >
                    {isEn ? "Details →" : "Fiche →"}
                  </Link>
                </div>
              ))}
            </div>
          </GlassCard>
        )}

        {/* Paginated Perfume Grid */}
        <section aria-labelledby="family-catalog-heading" className="space-y-4">
          <div>
            <h2
              id="family-catalog-heading"
              className="font-display text-2xl sm:text-3xl font-medium text-white"
            >
              {isEn ? `${label} Selection` : `Sélection ${label}`}
            </h2>
            <p className="text-xs text-slate-400">
              {isEn
                ? `Page ${data.page} of ${data.totalPages} • Sorted by popularity`
                : `Page ${data.page} sur ${data.totalPages} • Classées par popularité`}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.items.map((perfume) => (
              <PerfumeCard key={perfume.perfume_id} perfume={perfume} locale={locale} />
            ))}
          </div>

          {data.totalPages > 1 && (
            <nav
              aria-label={isEn ? "Olfactory family pagination" : "Pagination de la famille olfactive"}
              className="flex items-center justify-center gap-3 pt-4"
            >
              {data.page > 1 ? (
                <Link
                  href={
                    data.page === 2
                      ? `/familles/${familySeo.slug}`
                      : `/familles/${familySeo.slug}?page=${data.page - 1}`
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
                  href={`/familles/${familySeo.slug}?page=${data.page + 1}`}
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
            {isEn ? `Frequently Asked Questions — ${label}` : `Questions Fréquentes — ${label}`}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-white">
            {isEn ? `Understanding the ${label} family` : `Comprendre la famille ${label}`}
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

        {/* Internal SEO Mesh: Other Olfactory Families */}
        <GlassCard padding="md" className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/85">
            {isEn ? "Explore other olfactory families" : "Découvrir les autres familles olfactives"}
          </p>
          <div className="flex flex-wrap gap-2">
            {FAMILY_SEO_LIST.filter((f) => f.id !== familySeo.id).map((fam) => (
              <Link
                key={fam.id}
                href={`/familles/${fam.slug}`}
                className="rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-300/45 hover:text-amber-100 transition-colors"
              >
                {isEn ? fam.labelEn : fam.labelFr} →
              </Link>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
