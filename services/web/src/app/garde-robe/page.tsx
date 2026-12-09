import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { SavedDupeRow, SavedPerfumeRow, UserProfile } from "@/lib/types";
import { WardrobeClient } from "@/components/wardrobe/WardrobeClient";

export const metadata: Metadata = {
  title: "Ma Garde-Robe Olfactive",
  description:
    "Retrouvez votre collection personnelle de parfums, vos dupes orientaux comparés et votre profil olfactif Mir'at Oud.",
};

export default async function GardeRobePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion?next=/garde-robe");
  }

  const [profileRes, perfumesRes, dupesRes] = await Promise.all([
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
  ]);

  return (
    <WardrobeClient
      userEmail={user.email ?? ""}
      userId={user.id}
      initialProfile={(profileRes.data as UserProfile | null) ?? null}
      initialPerfumes={(perfumesRes.data as SavedPerfumeRow[] | null) ?? []}
      initialDupes={(dupesRes.data as SavedDupeRow[] | null) ?? []}
    />
  );
}
