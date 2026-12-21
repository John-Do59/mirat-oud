import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { LiquidGlassNavbar } from "@/components/branding/LiquidGlassNavbar";

const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&family=Jost:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400;1,500;1,600&display=swap";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://miratoud.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Mir'at Oud — مِرْآة العُود | Intelligence Olfactive & Alternatives Orientales",
    template: "%s | Mir'at Oud — مِرْآة العُود",
  },
  description:
    "Plateforme d'intelligence olfactive dédiée à la parfumerie orientale : découvrez les meilleures alternatives orientales (dupes), prédisez la tenue, le sillage et la saisonnalité avec explication note par note, et simulez vos associations en layering.",
  keywords: [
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
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: SITE_URL,
    siteName: "Mir'at Oud — مِرْآة العُود",
    title: "Mir'at Oud — Intelligence Olfactive & Alternatives Orientales",
    description:
      "Comparez 140 237 fragrances, identifiez les meilleures alternatives orientales, prédisez la tenue & le sillage note par note, et testez vos accords en layering.",
    images: [
      {
        url: "/brand/hero-mirror-banner.webp",
        width: 1344,
        height: 756,
        alt: "Mir'at Oud — Intelligence Olfactive & Parfumerie Orientale",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Mir'at Oud — Intelligence Olfactive & Alternatives Orientales",
    description:
      "140 237 fragrances analysées, alternatives orientales par proximité olfactive, tenue & sillage expliqués par l'IA, et simulateur de layering.",
    images: ["/brand/hero-mirror-banner.webp"],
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

const WEBSITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Mir'at Oud",
  alternateName: "مِرْآة العُود",
  url: SITE_URL,
  inLanguage: "fr-FR",
  description:
    "Plateforme d'intelligence olfactive dédiée aux alternatives orientales, à la prédiction de tenue et sillage et au layering.",
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_URL}/explorer?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#07090F",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('mirat-theme');if(t!=='light'&&t!=='dark'){t='dark';}var r=document.documentElement;r.dataset.theme=t;r.classList.toggle('dark',t==='dark');r.classList.toggle('light',t==='light');r.style.colorScheme=t;}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" data-theme="dark" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_JSON_LD) }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
      </head>
      <body className="antialiased selection:bg-amber-400/30 selection:text-amber-100">
        <div className="relative flex min-h-screen flex-col">
          <LiquidGlassNavbar />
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
              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-1 text-slate-500">
                <span>
                  140 237 fragrances • Maisons Orientales &amp; Haute Parfumerie
                </span>
                <Link
                  href="/mentions-legales"
                  className="text-slate-400 hover:text-amber-200 underline underline-offset-4 transition-colors"
                >
                  Mentions légales
                </Link>
                <Link
                  href="/confidentialite"
                  className="text-slate-400 hover:text-amber-200 underline underline-offset-4 transition-colors"
                >
                  Confidentialité &amp; RGPD
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
