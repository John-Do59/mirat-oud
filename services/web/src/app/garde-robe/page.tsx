import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type {
  SavedDupeRow,
  SavedPerfumeRow,
  SavedPredictionRow,
  UserProfile,
} from "@/lib/types";
import { WardrobeClient } from "@/components/wardrobe/WardrobeClient";

export const metadata: Metadata = {
  title: "Ma Garde-Robe Olfactive",
  description:
    "Retrouvez votre collection personnelle de parfums, vos comparaisons d'alternatives orientales, vos prédictions IA et votre profil olfactif Mir'at Oud.",
  robots: { index: false, follow: false },
};

interface GardeRobePageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function GardeRobePage({ searchParams }: GardeRobePageProps) {
  const { tab } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion?next=/garde-robe");
  }

  const [profileRes, perfumesRes, dupesRes, predictionsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("saved_perfumes")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("saved_dupes")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("saved_predictions")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const initialTab =
    tab === "dupes" || tab === "predictions" || tab === "profile" ? tab : "collection";

  return (
    <WardrobeClient
      userEmail={user.email ?? ""}
      userId={user.id}
      initialTab={initialTab}
      initialProfile={(profileRes.data as UserProfile | null) ?? null}
      initialPerfumes={(perfumesRes.data as SavedPerfumeRow[] | null) ?? []}
      initialDupes={(dupesRes.data as SavedDupeRow[] | null) ?? []}
      initialPredictions={(predictionsRes.data as SavedPredictionRow[] | null) ?? []}
    />
  );
}
