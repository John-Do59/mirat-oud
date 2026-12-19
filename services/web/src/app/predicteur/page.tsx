import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PredictorClient } from "@/components/predictor/PredictorClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Studio Prédictif IA & Simulateur de Layering",
  description:
    "Simulez une composition olfactive ou un duo de layering oriental et estimez tenue, sillage, saisonnalité et harmonie grâce à l'IA Mir'at Oud.",
};

interface PredictorPageProps {
  searchParams: Promise<{ tab?: string; base?: string }>;
}

export default async function PredictorPage({ searchParams }: PredictorPageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const initialTab = params.tab === "layering" ? "layering" : "formula";
  const initialBaseId = params.base ? String(params.base) : null;

  if (!user) {
    const nextQs = new URLSearchParams();
    if (initialTab === "layering") nextQs.set("tab", "layering");
    if (initialBaseId) nextQs.set("base", initialBaseId);
    const nextPath = nextQs.toString() ? `/predicteur?${nextQs.toString()}` : "/predicteur";
    redirect(`/connexion?next=${encodeURIComponent(nextPath)}`);
  }

  return <PredictorClient initialTab={initialTab} initialBaseId={initialBaseId} />;
}
