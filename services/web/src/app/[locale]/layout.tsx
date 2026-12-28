import React from "react";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import "../globals.css";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { LiquidGlassNavbar } from "@/components/branding/LiquidGlassNavbar";
import { BackToTopButton } from "@/components/motion/BackToTopButton";
import {
  DEFAULT_OG_IMAGE,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  SITE_URL,
  buildHreflangAlternates,
  buildLocalizedUrl,
  safeJsonLd,
  slugifyBrand,
} from "@/lib/seo";
import { getOrientalHouses } from "@/lib/api";

const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&family=Jost:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400;1,500;1,600&display=swap";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  const t = await getTranslations({ locale, namespace: "metadata" });

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: t("defaultTitle"),
      template: t("titleTemplate"),
    },
    description: t("description"),
    keywords:
      locale === "en"
        ? [
            "Middle Eastern perfumery",
            "Oriental perfume alternatives",
            "Arabic perfume dupes",
            "Lattafa",
            "Armaf",
            "Afnan",
            "Paris Corner",
            "French Avenue",
            "Oriental perfume layering",
            "fragrance longevity prediction",
            "olfactory pyramid",
            "Mir'at Oud",
          ]
        : [
            "parfumerie orientale",
            "alternatives orientales",
            "dupes parfums orientaux",
            "Lattafa",
            "Armaf",
            "Afnan",
            "Paris Corner",
            "French Avenue",
            "layering oriental",
            "tenue parfum",
            "pyramide olfactive",
            "intelligence olfactive",
            "Mir'at Oud",
          ],
    authors: [{ name: "Amaury Rammanat — Mory AI Labs" }],
    creator: "Mir'at Oud",
    alternates: buildHreflangAlternates("/", locale),
    openGraph: {
      type: "website",
      locale: locale === "en" ? "en_US" : "fr_FR",
      alternateLocale: locale === "en" ? ["fr_FR"] : ["en_US"],
      url: buildLocalizedUrl("/", locale),
      siteName: "Mir'at Oud — مِرْآة العُود",
      title: t("ogTitle"),
      description: t("ogDescription"),
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
          type: "image/jpeg",
          alt: t("ogTitle"),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: t("ogTitle"),
      description: t("ogDescription"),
      images: [DEFAULT_OG_IMAGE],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-snippet": -1,
        "max-image-preview": "large",
      },
    },
  };
}

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#07090F",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('mirat-theme');if(t!=='light'&&t!=='dark'){t='dark';}var r=document.documentElement;r.dataset.theme=t;r.classList.toggle('dark',t==='dark');r.classList.toggle('light',t==='light');r.style.colorScheme=t;}catch(e){}})();`;

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  const locale: AppLocale = rawLocale;
  setRequestLocale(locale);

  const [messages, tMeta, tFooter, liveHouses] = await Promise.all([
    getMessages(),
    getTranslations({ locale, namespace: "metadata" }),
    getTranslations({ locale, namespace: "footer" }),
    getOrientalHouses(6).catch(() => []),
  ]);

  const topDropdownHouses = liveHouses.slice(0, 6).map((h) => ({
    name: h.brand,
    slug: slugifyBrand(h.brand),
    refs: String(h.perfume_count),
  }));

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Mir'at Oud",
    alternateName: "مِرْآة العُود",
    url: buildLocalizedUrl("/", locale),
    inLanguage: locale === "en" ? "en-US" : "fr-FR",
    description: tMeta("websiteDescription"),
    sameAs: ["https://www.instagram.com/miratoud/"],
    publisher: {
      "@type": "Organization",
      name: "Mir'at Oud",
      url: SITE_URL,
      email: "contact@miratoud.com",
      sameAs: ["https://www.instagram.com/miratoud/"],
    },
    potentialAction: {
      "@type": "SearchAction",
      target: `${buildLocalizedUrl("/explorer", locale)}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <html lang={locale} data-theme="dark" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
      </head>
      <body className="antialiased selection:bg-amber-400/30 selection:text-amber-100">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <div className="relative flex min-h-screen flex-col">
            <LiquidGlassNavbar topHouses={topDropdownHouses} />
            <main className="flex-1 pt-6">{children}</main>
            <footer className="site-footer mt-24 border-t border-white/[0.08] backdrop-blur-2xl">
              <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-6 py-8 text-xs text-slate-400">
                <div className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/mirat-oud-medallion-256.webp?v=2"
                    alt="Mir'at Oud"
                    width={28}
                    height={28}
                    loading="lazy"
                    className="h-7 w-7 rounded-full object-contain"
                  />
                  <span className="font-display text-base font-medium tracking-wide text-slate-100">
                    Mir&apos;at Oud
                  </span>
                  <span lang="ar" dir="rtl" className="font-arabic text-arabic-gold text-base">
                    مِرْآة العُود
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="uppercase tracking-[0.18em] text-[10px] text-slate-400">
                    by Mory AI Labs
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-2 text-slate-500">
                  <span>{tFooter("tagline")}</span>
                  <Link
                    href="/mentions-legales"
                    className="text-slate-400 hover:text-amber-200 underline underline-offset-4 transition-colors"
                  >
                    {tFooter("legal")}
                  </Link>
                  <Link
                    href="/confidentialite"
                    className="text-slate-400 hover:text-amber-200 underline underline-offset-4 transition-colors"
                  >
                    {tFooter("privacy")}
                  </Link>
                  <a
                    href="mailto:contact@miratoud.com"
                    aria-label={tFooter("contactAria")}
                    className="inline-flex items-center gap-1.5 text-slate-400 hover:text-amber-200 underline underline-offset-4 transition-colors"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-3.5 w-3.5"
                    >
                      <rect width="20" height="16" x="2" y="4" rx="2" />
                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                    </svg>
                    {tFooter("contact")}
                  </a>
                  <a
                    href="https://www.instagram.com/miratoud/"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={tFooter("instagramAria")}
                    title="@miratoud"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-slate-300 hover:border-amber-300/40 hover:text-amber-200 transition-colors"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-3.5 w-3.5"
                    >
                      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                    </svg>
                    <span>@miratoud</span>
                  </a>
                </div>
              </div>
            </footer>
          </div>
          <BackToTopButton />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
