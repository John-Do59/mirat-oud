"use client";

import React from "react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { ArrowRight } from "lucide-react";
import type { FamilyDistributionItem, OlfactoryFamily } from "@/lib/types";
import {
  OLFACTORY_FAMILY_LIST,
  getFamilyDescription,
  getFamilyHeroIngredient,
  getFamilyLabel,
  getFamilyTag,
} from "@/lib/olfactory";
import { getFamilySlug } from "@/lib/seo";
import { Reveal } from "@/components/motion/Reveal";
import { TextReveal } from "@/components/motion/TextReveal";
import { TiltSpotlightCard } from "@/components/motion/TiltSpotlightCard";

interface OlfactoryStylesSectionProps {
  locale: AppLocale;
  familyStats: FamilyDistributionItem[];
  activeFamily: OlfactoryFamily;
  onSelectFamily: (family: OlfactoryFamily) => void;
}

export function OlfactoryStylesSection({
  locale,
  familyStats,
  activeFamily,
  onSelectFamily,
}: OlfactoryStylesSectionProps) {
  const isEn = locale === "en";
  const numLocale = isEn ? "en-US" : "fr-FR";
  const familyCountMap = new Map(familyStats.map((f) => [f.olfactory_family, f]));

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
            {isEn ? "Olfactory Architecture" : "Architecture Olfactive"}
          </p>
          <TextReveal as="h2" className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
            {isEn
              ? "Explore the 5 Olfactory Styles & Families"
              : "Explorez les 5 Styles & Familles Olfactives"}
          </TextReveal>
        </div>
        <p className="text-xs text-slate-400">
          {isEn
            ? "Hover a family to tint the Liquid Glass ambiance live."
            : "Survolez une famille pour teinter l'ambiance Liquid Glass en direct."}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {OLFACTORY_FAMILY_LIST.map((fam, idx) => {
          const stats = familyCountMap.get(fam.id);
          const isSelected = activeFamily === fam.id;
          return (
            <Reveal key={fam.id} delay={idx * 0.05} className="h-full">
              <TiltSpotlightCard
                accentColor={`${fam.orbPrimary}44`}
                maxTilt={4.5}
                className="h-full rounded-[26px]"
              >
                <Link
                  href={`/familles/${getFamilySlug(fam.id)}`}
                  onMouseEnter={() => onSelectFamily(fam.id)}
                  onFocus={() => onSelectFamily(fam.id)}
                  className={`neo-visual-card group relative flex h-full flex-col justify-between min-h-[340px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 ${
                    isSelected ? "ring-1 ring-amber-300/60" : ""
                  }`}
                >
                  {/* Full-bleed chiaroscuro macro elixir photography */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fam.macroAsset}
                    alt={`${getFamilyLabel(fam, locale)} — Mir'at Oud`}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.07]"
                  />
                  {/* Balanced luxury shadow vignette for crisp legibility */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050406]/95 via-[#050406]/55 to-[#050406]/25"
                  />

                  {/* Top bar: subtle Mir'at Oud crest + Arabic family calligraphy */}
                  <div className="relative z-10 flex items-center justify-between gap-2 p-4 pb-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-300/30 bg-[#050406]/65 backdrop-blur-md p-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/brand/mirat-oud-medallion-256.webp?v=2"
                        alt="Mir'at Oud"
                        width={32}
                        height={32}
                        loading="lazy"
                        className="h-7 w-7 rounded-full object-contain"
                      />
                    </div>
                    <span
                      lang="ar"
                      dir="rtl"
                      className="font-arabic text-arabic-gold rounded-full border border-amber-300/20 bg-[#050406]/60 px-2.5 py-0.5 text-sm backdrop-blur-md"
                    >
                      {fam.arabicAccent}
                    </span>
                  </div>

                  {/* Bottom content block over chiaroscuro fade */}
                  <div className="relative z-10 mt-auto p-5 pt-16">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/25 bg-[#050406]/70 p-1 backdrop-blur-md">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={fam.iconAsset}
                          alt={getFamilyHeroIngredient(fam, locale)}
                          width={32}
                          height={32}
                          loading="lazy"
                          className="h-7 w-7 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.85)]"
                        />
                      </div>
                      <h3 className="font-display text-xl font-medium text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                        {getFamilyLabel(fam, locale)}
                      </h3>
                    </div>

                    <p className="mt-2 text-[11px] font-medium text-amber-200/95">
                      {getFamilyTag(fam, locale)}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-200/85 line-clamp-2">
                      {getFamilyDescription(fam, locale)}
                    </p>

                    <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-200/90">
                        {stats
                          ? `${stats.perfume_count.toLocaleString(numLocale)} ${isEn ? "refs" : "réf."}`
                          : "—"}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-amber-200 group-hover:text-amber-100">
                        {isEn ? "Explore" : "Explorer"}{" "}
                        <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              </TiltSpotlightCard>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
