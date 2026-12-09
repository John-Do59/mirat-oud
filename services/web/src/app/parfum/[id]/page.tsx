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
    return { title: "Parfum introuvable" };
  }
  return {
    title: `${perfume.name} — ${perfume.brand}`,
    description: `Pyramide olfactive, accords dominants, alternatives orientales (dupes) et prédiction CatBoost+SHAP pour ${perfume.name} de ${perfume.brand}.`,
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

  return (
    <PerfumeDetailClient
      perfume={perfume}
      initialDupes={initialDupes}
      prediction={prediction}
    />
  );
}
