import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type AppLocale } from "@/i18n/routing";
import { buildLocalizedPath } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import type {
  SavedDupeRow,
  SavedPerfumeRow,
  SavedPredictionRow,
  UserProfile,
} from "@/lib/types";
import { WardrobeClient } from "@/components/wardrobe/WardrobeClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  const t = await getTranslations({ locale, namespace: "metadata" });
  return {
    title: t("wardrobeTitle"),
    description: t("wardrobeDescription"),
    robots: { index: false, follow: false },
  };
}

interface GardeRobePageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function GardeRobePage({ params, searchParams }: GardeRobePageProps) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  setRequestLocale(locale);

  const { tab } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const nextPath = buildLocalizedPath("/garde-robe", locale);
    redirect(`${buildLocalizedPath("/connexion", locale)}?next=${encodeURIComponent(nextPath)}`);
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
