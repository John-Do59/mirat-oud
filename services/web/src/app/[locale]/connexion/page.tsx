import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type AppLocale } from "@/i18n/routing";
import { buildLocalizedPath } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/navigation";
import { AuthForm } from "@/components/auth/AuthForm";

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
    title: t("loginTitle"),
    description: t("loginDescription"),
    robots: { index: false, follow: false },
  };
}

interface ConnexionPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; confirmed?: string }>;
}

export default async function ConnexionPage({ params, searchParams }: ConnexionPageProps) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  setRequestLocale(locale);

  const { next, confirmed } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect(sanitizeNextPath(next, buildLocalizedPath("/", locale)));
  }

  return <AuthForm nextPath={next} confirmed={confirmed === "1"} />;
}
