import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PredictorClient } from "@/components/predictor/PredictorClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Studio Prédictif IA",
  description:
    "Simulez une composition olfactive et estimez sa tenue, son sillage et sa saison idéale grâce à l'intelligence olfactive Mir'at Oud.",
};

export default async function PredictorPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion?next=/predicteur");
  }

  return <PredictorClient />;
}
