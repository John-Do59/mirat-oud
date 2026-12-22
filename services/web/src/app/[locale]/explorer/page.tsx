import React, { Suspense } from "react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type AppLocale } from "@/i18n/routing";
import { buildHreflangAlternates } from "@/lib/seo";
import { ExplorerClient } from "@/components/explorer/ExplorerClient";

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
    title: t("explorerTitle"),
    description: t("explorerDescription"),
    alternates: buildHreflangAlternates("/explorer", locale),
  };
}

export default async function ExplorerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "metadata" });

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-6 py-16 text-sm text-slate-400">
          {t("explorerLoading")}
        </div>
      }
    >
      <ExplorerClient />
    </Suspense>
  );
}
