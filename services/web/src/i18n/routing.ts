import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["fr", "en"],
  defaultLocale: "fr",
  localePrefix: "as-needed",
  // Keep deterministic canonical URLs (/ = FR, /en = EN) without forced Accept-Language redirects
  // so Googlebot and international links always land on the exact requested language.
  localeDetection: false,
});

export type AppLocale = (typeof routing.locales)[number];

export function isAppLocale(value: string | undefined | null): value is AppLocale {
  return value === "fr" || value === "en";
}
