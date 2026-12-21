import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getOrientalDupes,
  getPerfumeDetail,
  predictPerfumePerformance,
} from "@/lib/api";
import { PerfumeDetailClient } from "@/components/perfume/PerfumeDetailClient";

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

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://miratoud.com";
  const productJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${perfume.name} — ${perfume.brand}`,
    brand: {
      "@type": "Brand",
      name: perfume.brand,
    },
    category: "Parfum",
    url: `${siteUrl}/parfum/${perfume.perfume_id}`,
    description:
      perfume.description ||
      `Profil olfactif, pyramide de notes et alternatives orientales pour ${perfume.name} de ${perfume.brand}.`,
    image: `${siteUrl}/bottles/${perfume.olfactory_family}.webp`,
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

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <PerfumeDetailClient
        perfume={perfume}
        initialDupes={initialDupes}
        prediction={prediction}
      />
    </>
  );
}
