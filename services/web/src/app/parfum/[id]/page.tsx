import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight, Building2, Layers, Sparkles } from "lucide-react";
import {
  getOrientalDupes,
  getPerfumeDetail,
  predictPerfumePerformance,
} from "@/lib/api";
import { PerfumeDetailClient } from "@/components/perfume/PerfumeDetailClient";
import { GlassCard } from "@/components/glass/GlassCard";
import { getOlfactoryTheme } from "@/lib/olfactory";
import {
  SITE_URL,
  buildBreadcrumbJsonLd,
  getFamilySlug,
  slugifyBrand,
} from "@/lib/seo";

interface PerfumePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PerfumePageProps): Promise<Metadata> {
  const { id } = await params;
  const perfume = await getPerfumeDetail(id);
  if (!perfume) {
    return { title: "Parfum introuvable", robots: { index: false, follow: false } };
  }
  const title = `${perfume.name} (${perfume.brand}) — Pyramide & Alternatives Orientales`;
  const description = `Pyramide olfactive, accords dominants, meilleures alternatives orientales (dupes), tenue, sillage et saison idéale pour ${perfume.name} de ${perfume.brand}.`;
  return {
    title,
    description,
    alternates: {
      canonical: `/parfum/${perfume.perfume_id}`,
    },
    openGraph: {
      type: "article",
      title,
      description,
      url: `/parfum/${perfume.perfume_id}`,
      images: [
        {
          url: `/bottles/${perfume.olfactory_family}.webp`,
          alt: `${perfume.name} — ${perfume.brand}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PerfumeDetailPage({ params }: PerfumePageProps) {
  const { id } = await params;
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
  const houseSlug = slugifyBrand(perfume.brand);
  const familySlug = getFamilySlug(perfume.olfactory_family);
  const topAlternatives = (initialDupes?.dupes ?? []).slice(0, 5);

  const productJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${perfume.name} — ${perfume.brand}`,
    brand: {
      "@type": "Brand",
      name: perfume.brand,
    },
    category: `Parfum — ${theme.labelFr}`,
    url: `${SITE_URL}/parfum/${perfume.perfume_id}`,
    description:
      perfume.description ||
      `Profil olfactif, pyramide de notes et alternatives orientales pour ${perfume.name} de ${perfume.brand}.`,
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

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Accueil", path: "/" },
    { name: theme.labelFr, path: `/familles/${familySlug}` },
    { name: perfume.brand, path: `/maisons/${houseSlug}` },
    { name: perfume.name, path: `/parfum/${perfume.perfume_id}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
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
                Explorer plus loin
              </p>
              <h2
                id="seo-internal-mesh-heading"
                className="font-display text-2xl sm:text-3xl font-medium text-white"
              >
                Maison, famille &amp; alternatives proches de {perfume.name}
              </h2>
            </div>
            <nav
              aria-label="Fil d'Ariane olfactif"
              className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400"
            >
              <Link href="/" className="hover:text-amber-200 transition-colors">
                Accueil
              </Link>
              <span aria-hidden="true">/</span>
              <Link href={`/familles/${familySlug}`} className="hover:text-amber-200 transition-colors">
                {theme.labelFr}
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
                  Maison de parfumerie
                </p>
                <p className="mt-1 font-display text-xl text-white group-hover:text-amber-100 truncate">
                  Tous les parfums {perfume.brand}
                </p>
                <p className="text-xs text-slate-400">
                  Catalogue complet, accords signatures et statistiques de tenue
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
                  Famille olfactive
                </p>
                <p className="mt-1 font-display text-xl text-white group-hover:text-amber-100 truncate">
                  Univers {theme.labelFr}
                </p>
                <p className="text-xs text-slate-400">
                  {theme.editorialTag} — créations orientales et guides de layering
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
                Top {topAlternatives.length} alternatives orientales les plus proches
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
