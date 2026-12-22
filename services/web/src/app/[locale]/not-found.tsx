"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";

export default function NotFound() {
  const locale = useLocale();
  const t = useTranslations("common");
  const isEn = locale === "en";

  return (
    <div className="relative">
      <AmbientOrbs family="amber_oriental" />
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <GlassCard padding="lg" className="space-y-5 flex flex-col items-center">
          <BottleSilhouette family="amber_oriental" isOriental={true} size="md" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">
            {isEn ? "404 • Fragrance not found" : "404 • Fragrance introuvable"}
          </p>
          <h1 className="text-2xl font-bold text-white">
            {isEn ? "This bottle has evaporated…" : "Ce flacon s'est évaporé…"}
          </h1>
          <p className="text-sm text-slate-300">{t("notFoundDesc")}</p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/"
              className="rounded-full border border-amber-300/45 bg-amber-400/20 px-5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 transition-colors"
            >
              {t("backHome")}
            </Link>
            <Link
              href="/explorer"
              className="rounded-full border border-white/15 bg-white/[0.05] px-5 py-2 text-xs font-medium text-slate-200 hover:border-white/30 hover:text-white transition-colors"
            >
              {t("exploreCatalog")}
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
