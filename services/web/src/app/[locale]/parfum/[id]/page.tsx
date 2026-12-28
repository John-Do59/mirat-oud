import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { ArrowRight, Building2, Layers, Sparkles } from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import {
  getOrientalDupes,
  getPerfumeDetail,
  predictPerfumePerformance,
} from "@/lib/api";
import { PerfumeDetailClient } from "@/components/perfume/PerfumeDetailClient";
import { GlassCard } from "@/components/glass/GlassCard";
import { getFamilyLabel, getFamilyTag, getOlfactoryTheme } from "@/lib/olfactory";
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  SITE_URL,
  buildBreadcrumbJsonLd,
  buildHreflangAlternates,
  buildLocalizedUrl,
  getFamilyOgImage,
  getFamilySlug,
  safeJsonLd,
  slugifyBrand,
} from "@/lib/seo";

interface PerfumePageProps {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata({ params }: PerfumePageProps): Promise<Metadata> {
  const { locale: rawLocale, id } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  const perfume = await getPerfumeDetail(id);
  if (!perfume) {
    return {
      title: locale === "en" ? "Perfume not found" : "Parfum introuvable",
      robots: { index: false, follow: false },
    };
  }
  const title =
    locale === "en"
      ? `${perfume.name} (${perfume.brand}) — Notes Pyramid & Oriental Alternatives`
      : `${perfume.name} (${perfume.brand}) — Pyramide & Alternatives Orientales`;
  const description =
    locale === "en"
      ? `Olfactory pyramid, main accords, closest Oriental alternatives (dupes), longevity, sillage, and ideal season for ${perfume.name} by ${perfume.brand}.`
      : `Pyramide olfactive, accords dominants, meilleures alternatives orientales (dupes), tenue, sillage et saison idéale pour ${perfume.name} de ${perfume.brand}.`;
  const path = `/parfum/${perfume.perfume_id}`;
  const ogImage = getFamilyOgImage(perfume.olfactory_family);

  return {
    title,
    description,
    alternates: buildHreflangAlternates(path, locale),
    openGraph: {
      type: "article",
      locale: locale === "en" ? "en_US" : "fr_FR",
      title,
      description,
      url: buildLocalizedUrl(path, locale),
      images: [
        {
          url: ogImage,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
          type: "image/jpeg",
          alt: `${perfume.name} — ${perfume.brand}`,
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

export default async function PerfumeDetailPage({ params }: PerfumePageProps) {
  const { locale: rawLocale, id } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  setRequestLocale(locale);
  const isEn = locale === "en";

  const perfume = await getPerfumeDetail(id);
  if (!perfume) {
    notFound();
  }

  const [dupesResult, predictionResult] = await Promise.allSettled([
    getOrientalDupes(perfume.perfume_id, { limit: 12 }),
    predictPerfumePerformance(perfume.perfume_id, 8),
  ]);

  const initialDupes = dupesResult.status === "fulfilled" ? dupesResult.value : null;
  const prediction = predictionResult.status === "fulfilled" ? predictionResult.value : null;

  const theme = getOlfactoryTheme(perfume.olfactory_family);
  const familyLabel = getFamilyLabel(theme, locale);
  const familyTag = getFamilyTag(theme, locale);
  const houseSlug = slugifyBrand(perfume.brand);
  const familySlug = getFamilySlug(perfume.olfactory_family);
  const topAlternatives = (initialDupes?.dupes ?? []).slice(0, 5);
  const path = `/parfum/${perfume.perfume_id}`;

  const productJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${perfume.name} — ${perfume.brand}`,
    brand: {
      "@type": "Brand",
      name: perfume.brand,
    },
    category: isEn ? `Perfume — ${familyLabel}` : `Parfum — ${familyLabel}`,
    url: buildLocalizedUrl(path, locale),
    description:
      perfume.description ||
      (isEn
        ? `Olfactory profile, notes pyramid, and Oriental alternatives for ${perfume.name} by ${perfume.brand}.`
        : `Profil olfactif, pyramide de notes et alternatives orientales pour ${perfume.name} de ${perfume.brand}.`),
    image: `${SITE_URL}/bottles/${perfume.olfactory_family}.webp`,
  };
  if (perfume.community.rating_score && perfume.community.rating_votes > 0) {
    productJsonLd.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(perfume.community.rating_score.toFixed(2)),
      bestRating: 5,
      worstRating: 1,
      ratingCount: perfume.community.rating_votes,
    };
  }
  if (perfume.pricing?.price_per_100ml_eur && perfume.pricing.confidence !== "none") {
    productJsonLd.offers = {
      "@type": "Offer",
      priceCurrency: "EUR",
      price: Number(perfume.pricing.price_per_100ml_eur.toFixed(2)),
      availability: "https://schema.org/InStock",
    };
  }

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: isEn ? "Home" : "Accueil", path: "/" },
      { name: familyLabel, path: `/familles/${familySlug}` },
      { name: perfume.brand, path: `/maisons/${houseSlug}` },
      { name: perfume.name, path },
    ],
    locale
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <PerfumeDetailClient
        perfume={perfume}
        initialDupes={initialDupes}
        prediction={prediction}
      />

      {/* Server-rendered Internal SEO Mesh (Zero client JS) */}
      <section
        aria-labelledby="seo-internal-mesh-heading"
        className="mx-auto max-w-6xl px-4 sm:px-6 pb-20 -mt-10"
      >
        <GlassCard padding="lg" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
                {isEn ? "Explore further" : "Explorer plus loin"}
              </p>
              <h2
                id="seo-internal-mesh-heading"
                className="font-display text-2xl sm:text-3xl font-medium text-white"
              >
                {isEn
                  ? `House, family & closest alternatives to ${perfume.name}`
                  : `Maison, famille & alternatives proches de ${perfume.name}`}
              </h2>
            </div>
            <nav
              aria-label={isEn ? "Olfactory breadcrumb" : "Fil d'Ariane olfactif"}
              className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400"
            >
              <Link href="/" className="hover:text-amber-200 transition-colors">
                {isEn ? "Home" : "Accueil"}
              </Link>
              <span aria-hidden="true">/</span>
              <Link href={`/familles/${familySlug}`} className="hover:text-amber-200 transition-colors">
                {familyLabel}
              </Link>
              <span aria-hidden="true">/</span>
              <Link href={`/maisons/${houseSlug}`} className="hover:text-amber-200 transition-colors">
                {perfume.brand}
              </Link>
            </nav>
          </div>

          {/* House & Family Hub Links */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Link
              href={`/maisons/${houseSlug}`}
              className="group glass-capsule rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-amber-300/45 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300/90 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5" />
                  {isEn ? "Perfume house" : "Maison de parfumerie"}
                </p>
                <p className="mt-1 font-display text-xl text-white group-hover:text-amber-100 truncate">
                  {isEn ? `All ${perfume.brand} perfumes` : `Tous les parfums ${perfume.brand}`}
                </p>
                <p className="text-xs text-slate-400">
                  {isEn
                    ? "Full catalog, signature accords, and longevity benchmarks"
                    : "Catalogue complet, accords signatures et statistiques de tenue"}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-amber-300 group-hover:translate-x-0.5 transition-transform" />
            </Link>

            <Link
              href={`/familles/${familySlug}`}
              className="group glass-capsule rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-amber-300/45 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300/90 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5" />
                  {isEn ? "Olfactory family" : "Famille olfactive"}
                </p>
                <p className="mt-1 font-display text-xl text-white group-hover:text-amber-100 truncate">
                  {isEn ? `${familyLabel} Universe` : `Univers ${familyLabel}`}
                </p>
                <p className="text-xs text-slate-400">
                  {isEn
                    ? `${familyTag} — Oriental creations and layering guides`
                    : `${familyTag} — créations orientales et guides de layering`}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-amber-300 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          {/* Top 3-5 Closest Oriental Alternatives */}
          {topAlternatives.length > 0 && (
            <div className="space-y-3 border-t border-white/10 pt-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-300/90">
                <Sparkles className="h-3.5 w-3.5" />
                {isEn
                  ? `Top ${topAlternatives.length} closest Oriental alternatives`
                  : `Top ${topAlternatives.length} alternatives orientales les plus proches`}
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {topAlternatives.map((alt) => (
                  <li
                    key={alt.perfume_id}
                    className="glass-capsule rounded-2xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/maisons/${slugifyBrand(alt.brand)}`}
                        className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300/90 hover:text-amber-200 block truncate"
                      >
                        {alt.brand}
                      </Link>
                      <Link
                        href={`/parfum/${alt.perfume_id}`}
                        className="font-display text-lg text-white hover:text-amber-100 block truncate"
                      >
                        {alt.name}
                      </Link>
                    </div>
                    <Link
                      href={`/parfum/${alt.perfume_id}`}
                      className="tabular-nums shrink-0 rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 transition-colors"
                    >
                      {Math.round(alt.similarity_score * 100)}% →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </GlassCard>
      </section>
    </>
  );
}
