import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { ArrowRight, Building2, ChevronDown, HelpCircle, Layers, Sparkles } from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import {
  getOrientalDupes,
  getPerfumeDetail,
  predictPerfumePerformance,
  suggestLayeringPartners,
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
      ? `${perfume.name} (${perfume.brand}) — Oriental Alternatives, Dupes & Notes Pyramid`
      : `Alternative orientale & Dupe de ${perfume.name} (${perfume.brand}) — Pyramide & Tenue`;
  const description =
    locale === "en"
      ? `Discover the closest Oriental alternatives (dupes) to ${perfume.name} by ${perfume.brand}: side-by-side notes pyramid (top, heart, base), longevity, sillage, and layering partners.`
      : `Découvrez la meilleure alternative orientale (dupe) à ${perfume.name} de ${perfume.brand} : pyramide olfactive comparée (tête, cœur, fond), tenue, sillage et accords de layering.`;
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

  const [dupesResult, predictionResult, layeringResult] = await Promise.allSettled([
    getOrientalDupes(perfume.perfume_id, { limit: 12 }),
    predictPerfumePerformance(perfume.perfume_id, 8),
    suggestLayeringPartners(perfume.perfume_id, { limit: 3 }),
  ]);

  const initialDupes = dupesResult.status === "fulfilled" ? dupesResult.value : null;
  const prediction = predictionResult.status === "fulfilled" ? predictionResult.value : null;
  const layeringSuggestions =
    layeringResult.status === "fulfilled" ? layeringResult.value : null;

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

  // Dynamic, data-grounded FAQ items (FR / EN) for Long-Tail SEO + FAQPage JSON-LD
  const champ = topAlternatives[0] ?? null;
  const otherHouses = Array.from(
    new Set(
      topAlternatives
        .slice(1, 4)
        .map((a) => a.brand)
        .filter((b) => b && b !== champ?.brand)
    )
  ).slice(0, 2);

  const lonScore = perfume.community.longevity_score ?? prediction?.longevity.score ?? null;
  const silScore = perfume.community.sillage_score ?? prediction?.sillage.score ?? null;
  const rawSeason = (
    perfume.seasonality.dominant_season ??
    prediction?.seasonality.dominant_season ??
    ""
  ).toLowerCase();
  const seasonLabelMap: Record<string, { fr: string; en: string }> = {
    winter: { fr: "l'hiver", en: "winter" },
    fall: { fr: "l'automne", en: "autumn" },
    autumn: { fr: "l'automne", en: "autumn" },
    spring: { fr: "le printemps", en: "spring" },
    summer: { fr: "l'été", en: "summer" },
  };
  const seasonText = seasonLabelMap[rawSeason]
    ? isEn
      ? seasonLabelMap[rawSeason].en
      : seasonLabelMap[rawSeason].fr
    : null;

  const topPartner = layeringSuggestions?.partners?.[0] ?? null;

  const faqItems: { question: string; answer: string }[] = [
    {
      question: isEn
        ? `What is the closest Oriental alternative (dupe) to ${perfume.name} by ${perfume.brand}?`
        : `Quelle est la meilleure alternative orientale (dupe) à ${perfume.name} de ${perfume.brand} ?`,
      answer: champ
        ? isEn
          ? `According to Mir'at Oud's olfactory similarity engine, ${champ.name} by ${champ.brand} is the #1 Oriental match for ${perfume.name} (${Math.round(champ.similarity_score * 100)}% profile proximity${
              champ.shared_notes.length > 0
                ? `, sharing ${champ.shared_notes.slice(0, 4).join(", ")}`
                : ""
            }).${
              otherHouses.length > 0
                ? ` Notable alternatives from other Middle Eastern houses also include creations by ${otherHouses.join(" and ")}.`
                : ""
            }`
          : `Selon le moteur de similarité olfactive Mir'at Oud, ${champ.name} de ${champ.brand} est l'alternative orientale n°1 à ${perfume.name} (${Math.round(champ.similarity_score * 100)} % de proximité olfactive${
              champ.shared_notes.length > 0
                ? `, avec en commun ${champ.shared_notes.slice(0, 4).join(", ")}`
                : ""
            }).${
              otherHouses.length > 0
                ? ` D'autres maisons orientales comme ${otherHouses.join(" ou ")} proposent également des interprétations proches à comparer dans le tableau ci-dessus.`
                : ""
            }`
        : isEn
          ? `Mir'at Oud compares ${perfume.name} against 7,743 Oriental creations across 71 Middle Eastern houses by olfactory pyramid, accords, and molecular profile.`
          : `Mir'at Oud compare ${perfume.name} à 7 743 créations orientales issues de 71 maisons du Moyen-Orient grâce à sa pyramide olfactive, ses accords et son profil moléculaire.`,
    },
    {
      question: isEn
        ? `What are the longevity, sillage, and best season for ${perfume.name}?`
        : `Quelle est la tenue, le sillage et la saison idéale de ${perfume.name} ?`,
      answer: isEn
        ? `${perfume.name} belongs to the ${familyLabel} family.${
            lonScore !== null
              ? ` Its longevity is rated ${lonScore.toFixed(1)}/5`
              : ""
          }${
            silScore !== null
              ? `${lonScore !== null ? " with a sillage of " : " Its sillage is rated "}${silScore.toFixed(1)}/4`
              : ""
          }${lonScore !== null || silScore !== null ? "." : ""}${
            seasonText
              ? ` It performs best during ${seasonText}.`
              : " Check the CatBoost performance analysis above for seasonal wear recommendations."
          }`
        : `${perfume.name} appartient à la famille ${familyLabel}.${
            lonScore !== null
              ? ` Sa tenue est évaluée à ${lonScore.toFixed(1)}/5`
              : ""
          }${
            silScore !== null
              ? `${lonScore !== null ? " pour un sillage de " : " Son sillage atteint "}${silScore.toFixed(1)}/4`
              : ""
          }${lonScore !== null || silScore !== null ? "." : ""}${
            seasonText
              ? ` La saison idéale pour le porter est ${seasonText}.`
              : " Consultez l'analyse CatBoost ci-dessus pour ses recommandations de port."
          }`,
    },
    {
      question: isEn
        ? `Which Oriental perfume pairs best with ${perfume.name} for layering?`
        : `Avec quel parfum oriental associer ${perfume.name} en layering ?`,
      answer: topPartner
        ? isEn
          ? `Our NPMI note-synergy engine recommends layering ${perfume.name} with ${topPartner.name} by ${topPartner.brand} (${Math.round(topPartner.harmony_score)}/100 harmony score). Apply ${
              topPartner.recommended_role === "base" ? topPartner.name : perfume.name
            } first as the fixing base, then layer ${
              topPartner.recommended_role === "base" ? perfume.name : topPartner.name
            } on top.`
          : `Notre moteur de synergie de notes (NPMI) recommande d'associer ${perfume.name} avec ${topPartner.name} de ${topPartner.brand} (harmonie ${Math.round(topPartner.harmony_score)}/100). Appliquez d'abord ${
              topPartner.recommended_role === "base" ? topPartner.name : perfume.name
            } en 1re couche fixatrice, puis superposez ${
              topPartner.recommended_role === "base" ? perfume.name : topPartner.name
            } en 2e couche.`
        : isEn
          ? `You can simulate custom Oriental layering combinations for ${perfume.name} in the Mir'at Oud Layering Simulator to optimize volatility order and longevity.`
          : `Vous pouvez simuler des accords de layering oriental sur mesure avec ${perfume.name} dans le Simulateur de Layering Mir'at Oud pour optimiser l'ordre d'application et la tenue.`,
    },
  ];

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }}
      />
      <PerfumeDetailClient
        perfume={perfume}
        initialDupes={initialDupes}
        prediction={prediction}
        layeringSuggestions={layeringSuggestions}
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

          {/* Server-rendered Long-Tail SEO FAQ Accordion (Native <details>/<summary>) */}
          <div className="space-y-3 border-t border-white/10 pt-5">
            <h3
              id="perfume-faq-heading"
              className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-300/90"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {isEn
                ? `Frequently asked questions about ${perfume.name}`
                : `Questions fréquentes sur ${perfume.name}`}
            </h3>
            <div className="space-y-2.5">
              {faqItems.map((item) => (
                <details
                  key={item.question}
                  className="mirat-disclosure glass-capsule rounded-2xl px-4 py-3"
                >
                  <summary className="flex items-center justify-between gap-3 text-sm font-medium text-white hover:text-amber-100 transition-colors">
                    <span>{item.question}</span>
                    <ChevronDown
                      className="mirat-chevron h-4 w-4 shrink-0 text-amber-300/90"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="pt-2.5 text-sm leading-relaxed text-slate-300">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </GlassCard>
      </section>
    </>
  );
}
