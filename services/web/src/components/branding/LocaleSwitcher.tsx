"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

interface LocaleSwitcherProps {
  compact?: boolean;
}

export function LocaleSwitcher({ compact = false }: LocaleSwitcherProps) {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("nav");

  function switchLocale(nextLocale: AppLocale) {
    if (nextLocale === locale) return;
    const search = typeof window !== "undefined" ? window.location.search : "";
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    router.replace(`${pathname}${search}${hash}`, { locale: nextLocale });
  }

  return (
    <div
      role="group"
      aria-label={t("switchLanguage")}
      className={`liquid-tab-rail inline-flex items-center rounded-full p-0.5 ${
        compact ? "text-[11px]" : "text-xs"
      }`}
    >
      {(["fr", "en"] as const).map((code) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => switchLocale(code)}
            aria-pressed={active}
            lang={code}
            className={`rounded-full font-semibold uppercase tracking-wider transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80 ${
              compact ? "px-2 py-1 text-[10px]" : "px-2.5 py-1 text-[11px]"
            } ${
              active
                ? "liquid-tab-pill text-amber-100"
                : "text-slate-300 hover:text-white"
            }`}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
