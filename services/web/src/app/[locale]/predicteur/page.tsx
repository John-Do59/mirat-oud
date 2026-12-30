import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type AppLocale } from "@/i18n/routing";
import { buildLocalizedPath } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { PredictorClient } from "@/components/predictor/PredictorClient";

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
    title: t("predictorTitle"),
    description: t("predictorDescription"),
    robots: { index: false, follow: false },
  };
}

interface PredictorPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string; base?: string; top?: string }>;
}

export default async function PredictorPage({ params, searchParams }: PredictorPageProps) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  setRequestLocale(locale);

  const sp = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const initialTab = sp.tab === "layering" ? "layering" : "formula";
  const initialBaseId = sp.base ? String(sp.base) : null;
  const initialTopId = sp.top ? String(sp.top) : null;

  if (!user) {
    const nextQs = new URLSearchParams();
    if (initialTab === "layering") nextQs.set("tab", "layering");
    if (initialBaseId) nextQs.set("base", initialBaseId);
    if (initialTopId) nextQs.set("top", initialTopId);
    const baseRoute = buildLocalizedPath("/predicteur", locale);
    const nextPath = nextQs.toString() ? `${baseRoute}?${nextQs.toString()}` : baseRoute;
    redirect(`${buildLocalizedPath("/connexion", locale)}?next=${encodeURIComponent(nextPath)}`);
  }

  return (
    <PredictorClient
      initialTab={initialTab}
      initialBaseId={initialBaseId}
      initialTopId={initialTopId}
    />
  );
}
