"use client";

import React from "react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { ArrowRight, Sparkles } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { TextReveal } from "@/components/motion/TextReveal";

interface EditorialCampaignSectionProps {
  locale: AppLocale;
}

interface EditorialCardItem {
  id: string;
  href: string;
  image: string;
  imageAlt: string;
  medallionAlt: string;
  badgeFr: string;
  badgeEn: string;
  arabic: string;
  titlePrefixFr: string;
  titleHighlightFr: string;
  titlePrefixEn: string;
  titleHighlightEn: string;
  descriptionFr: string;
  descriptionEn: string;
  notesFr: string[];
  notesEn: string[];
  ctaFr: string;
  ctaEn: string;
  delay: number;
}

const EDITORIAL_CARDS: EditorialCardItem[] = [
  {
    id: "female",
    href: "/explorer?gender=female&oriental=true",
    image: "/brand/editorial-femme-light.webp",
    imageAlt:
      "Mir'at Oud Pour Elle — Salon Haussmannien Crème et Or, vaporisation haute parfumerie",
    medallionAlt: "Emblème Mir'at Oud",
    badgeFr: "Pour Elle",
    badgeEn: "For Her",
    arabic: "لَهَا",
    titlePrefixFr: "Élégance & ",
    titleHighlightFr: "Sillage Velouté",
    titlePrefixEn: "Elegance & ",
    titleHighlightEn: "Velvety Trail",
    descriptionFr: "Rose de Taïf, vanille de Madagascar, praline ambrée et muscs soyeux.",
    descriptionEn: "Taif rose, Madagascar vanilla, amber praline, and silky musks.",
    notesFr: ["Rose de Taïf", "Vanille", "Ambre", "Musc"],
    notesEn: ["Taif Rose", "Vanilla", "Amber", "Musk"],
    ctaFr: "Explorer Pour Elle",
    ctaEn: "Explore For Her",
    delay: 0,
  },
  {
    id: "unisex",
    href: "/explorer?gender=unisex&oriental=true",
    image: "/brand/editorial-duo-haussmann.webp",
    imageAlt: "Mir'at Oud Unisex",
    medallionAlt: "Mir'at Oud",
    badgeFr: "Créations Mixtes",
    badgeEn: "Unisex Creations",
    arabic: "للجنسين",
    titlePrefixFr: "L'Art de Vivre ",
    titleHighlightFr: "Sans Frontière",
    titlePrefixEn: "Art de Vivre ",
    titleHighlightEn: "Without Borders",
    descriptionFr:
      "Extraits de parfum et élixirs de niche partagés — du safran doré au bois d'oud royal.",
    descriptionEn:
      "Shared niche extraits and elixirs — from golden saffron to royal agarwood.",
    notesFr: ["Oud Royal", "Ambre Gris", "Fève Tonka", "Encens"],
    notesEn: ["Royal Oud", "Ambergris", "Tonka Bean", "Incense"],
    ctaFr: "Explorer les Mixtes",
    ctaEn: "Explore Unisex",
    delay: 0.09,
  },
  {
    id: "male",
    href: "/explorer?gender=male&oriental=true",
    image: "/brand/editorial-homme-light.webp",
    imageAlt: "Mir'at Oud For Him",
    medallionAlt: "Mir'at Oud",
    badgeFr: "Pour Lui",
    badgeEn: "For Him",
    arabic: "لَهُ",
    titlePrefixFr: "Caractère & ",
    titleHighlightFr: "Bois d'Oud",
    titlePrefixEn: "Character & ",
    titleHighlightEn: "Agarwood",
    descriptionFr: "Oud fumé, safran incandescent, cannelle épicée et bois de santal noble.",
    descriptionEn: "Smoky oud, glowing saffron, warm cinnamon, and noble sandalwood.",
    notesFr: ["Bois d'Oud", "Safran", "Cannelle", "Santal"],
    notesEn: ["Agarwood", "Saffron", "Cinnamon", "Sandalwood"],
    ctaFr: "Explorer Pour Lui",
    ctaEn: "Explore For Him",
    delay: 0.18,
  },
];

export function EditorialCampaignSection({ locale }: EditorialCampaignSectionProps) {
  const isEn = locale === "en";

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
            <Sparkles className="h-3.5 w-3.5" />
            {isEn ? "A New Oriental Art de Vivre" : "Un Nouvel Art de Vivre Oriental"}
          </p>
          <TextReveal as="h2" className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
            {isEn ? "Oriental Signatures — " : "Signatures Orientales — "}
            <span className="italic text-gold-gradient">
              {isEn ? "For Her, Unisex & For Him" : "Pour Elle, Mixte & Pour Lui"}
            </span>
          </TextReveal>
        </div>
        <Link
          href="/explorer?oriental=true"
          className="luxury-btn-feedback inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-300/40 hover:text-amber-100"
        >
          {isEn ? "Browse all 7,887 Oriental fragrances" : "Voir les 7 887 fragrances orientales"}{" "}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {EDITORIAL_CARDS.map((card) => {
          const notes = isEn ? card.notesEn : card.notesFr;
          return (
            <Reveal key={card.id} delay={card.delay} className="h-full">
              <Link
                href={card.href}
                className="neo-visual-card group relative flex h-full flex-col justify-between min-h-[500px] sm:min-h-[560px] p-6 sm:p-7"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={card.image}
                  alt={card.imageAlt}
                  loading="lazy"
                  className="css-scroll-parallax absolute inset-0 h-full w-full object-cover object-top transition-transform duration-1000 ease-out group-hover:scale-[1.04]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#050406]/95 via-[#050406]/65 to-transparent"
                />
                <div className="relative z-10 flex items-center justify-between">
                  <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-[#050406]/70 px-3 py-1.5 backdrop-blur-md">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/brand/mirat-oud-medallion-256.webp?v=2"
                      alt={card.medallionAlt}
                      width={22}
                      height={22}
                      loading="lazy"
                      className="h-5 w-5 rounded-full object-contain"
                    />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.20em] text-amber-200">
                      {isEn ? card.badgeEn : card.badgeFr}
                    </span>
                  </div>
                  <span
                    lang="ar"
                    dir="rtl"
                    className="font-arabic text-arabic-gold rounded-full border border-amber-300/25 bg-[#050406]/65 px-2.5 py-0.5 text-lg backdrop-blur-md"
                  >
                    {card.arabic}
                  </span>
                </div>

                <div className="relative z-10 mt-auto space-y-2.5">
                  <h3 className="font-display text-3xl font-medium text-white leading-tight drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
                    {isEn ? card.titlePrefixEn : card.titlePrefixFr}
                    <span className="italic text-gold-gradient">
                      {isEn ? card.titleHighlightEn : card.titleHighlightFr}
                    </span>
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-200/90">
                    {isEn ? card.descriptionEn : card.descriptionFr}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {notes.map((note) => (
                      <span
                        key={note}
                        className="rounded-full border border-amber-300/25 bg-[#050406]/70 px-2.5 py-0.5 text-[10px] font-medium text-amber-100/95 backdrop-blur-md"
                      >
                        {note}
                      </span>
                    ))}
                  </div>
                  <div className="pt-2 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200 group-hover:text-amber-100">
                    {isEn ? card.ctaEn : card.ctaFr}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
