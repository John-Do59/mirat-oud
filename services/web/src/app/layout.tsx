import type { Metadata, Viewport } from "next";
import { Amiri, Cormorant_Garamond, Jost } from "next/font/google";
import "./globals.css";
import { LiquidGlassNavbar } from "@/components/branding/LiquidGlassNavbar";

const jost = Jost({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-jost",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Mir'at Oud — مِرْآة العُود | Oriental Fragrance & Dupe Intelligence",
    template: "%s | Mir'at Oud — مِرْآة العُود",
  },
  description:
    "Intelligence olfactive, recherche d'alternatives et dupes orientaux, prédiction de tenue et sillage par intelligence artificielle — by Mory AI Labs.",
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#07090F",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${jost.variable} ${cormorant.variable} ${amiri.variable} dark`}
    >
      <body className="text-slate-100 antialiased selection:bg-amber-400/30 selection:text-amber-100">
        <div className="relative flex min-h-screen flex-col">
          <LiquidGlassNavbar />
          <main className="flex-1 pt-6">{children}</main>
          <footer className="mt-24 border-t border-white/[0.08] bg-[#06080e]/75 backdrop-blur-2xl">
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
              <p className="text-center sm:text-right text-slate-500">
                140 228 fragrances • Maisons Orientales &amp; Haute Parfumerie • Intelligence Olfactive par Mory AI Labs
              </p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
