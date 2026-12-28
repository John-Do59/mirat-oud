"use client";

import React from "react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FlaskConical,
  GitCompareArrows,
  Heart,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { GlassCard } from "@/components/glass/GlassCard";
import { Reveal } from "@/components/motion/Reveal";
import { TextReveal } from "@/components/motion/TextReveal";
import { TiltSpotlightCard } from "@/components/motion/TiltSpotlightCard";

interface SaasPillarsSectionProps {
  locale: AppLocale;
}

const SAAS_PILLARS_FR = [
  {
    num: "01",
    badge: "Affinité Olfactive Orientale",
    title: "Trouvez l'alternative orientale exacte",
    description:
      "Comparez n'importe quel parfum de niche ou de créateur aux meilleures maisons orientales (Lattafa, Armaf, Rasasi, Afnan, Swiss Arabian…). Filtrez directement par concentration : Extrait de Parfum, EDP Intense, Élixir ou Attar.",
    highlights: [
      "Score de ressemblance ADN olfactif (accords + pyramide)",
      "Écarts de tenue & sillage face au parfum original",
      "Badges « Validé communauté » sur 9 562 paires",
    ],
    href: "/parfum/84109#dupes-orientaux",
    cta: "Voir un duel en direct",
    image: "/brand/boutique-flagship-dark.webp",
    imageAlt: "Vitrine-bibliothèque royale Mir'at Oud aux arches moucharabieh dorées",
    icon: GitCompareArrows,
  },
  {
    num: "02",
    badge: "Analyse Prédictive IA",
    title: "Prédisez tenue & sillage avant d'acheter",
    description:
      "Ne misez plus à l'aveugle : notre intelligence olfactive analyse accords, notes et concentration pour estimer la tenue, la projection et la saison idéale — en expliquant le rôle de chaque ingrédient.",
    highlights: [
      "Prédiction sur 140k parfums et sur vos formules sur-mesure",
      "Impact détaillé de chaque note sur la tenue (+ / -)",
      "Guide de port complet : saisons, Jour/Nuit & qualité/prix",
    ],
    href: "/predicteur",
    cta: "Ouvrir le Studio IA",
    image: "/brand/boutique-atelier-ia.webp",
    imageAlt: "Atelier du parfumeur IA Mir'at Oud aux molécules dorées et vitrines d'essences",
    icon: FlaskConical,
  },
  {
    num: "03",
    badge: "Espace Personnel Privé",
    title: "Pilotez votre Garde-Robe Olfactive",
    description:
      "Centralisez vos flacons possédés, vos envies (wishlist) et vos comparaisons d'alternatives orientales dans un coffre personnel chiffré, synchronisé sur tous vos appareils.",
    highlights: [
      "Collection structurée (Coup de cœur, Possédé, Wishlist, Testé)",
      "Sauvegarde de vos meilleurs duels olfactifs",
      "Ambiance Liquid Glass adaptée à votre famille signature",
    ],
    href: "/garde-robe",
    cta: "Créer ma Garde-Robe",
    image: "/brand/boutique-5-elixirs-dark.webp",
    imageAlt: "Étale complète des 5 élixirs Mir'at Oud devant vitrine orientale rétro-éclairée",
    icon: Heart,
  },
];

const WORKFLOW_STEPS_FR = [
  {
    step: "Étape 01",
    title: "Choisissez une fragrance",
    detail:
      "Tapez le nom d'un parfum culte (ex. Althaïr, Aventus, Tobacco Vanille) ou filtrez les 140 237 références par style olfactif.",
    icon: Search,
  },
  {
    step: "Étape 02",
    title: "Filtrez les alternatives orientales",
    detail:
      "Ciblez un Extrait de Parfum ou une Eau de Parfum, comparez les notes communes et lisez le verdict Tenue / Sillage.",
    icon: Compass,
  },
  {
    step: "Étape 03",
    title: "Validez avec l'IA & sauvegardez",
    detail:
      "Inspectez la frise d'évolution sur peau, le récit maison et l'impact des notes, puis enregistrez le flacon dans votre Garde-Robe.",
    icon: Sparkles,
  },
];

export function SaasPillarsSection({ locale }: SaasPillarsSectionProps) {
  const isEn = locale === "en";

  const saasPillars = isEn
    ? [
        {
          ...SAAS_PILLARS_FR[0],
          badge: "Oriental Olfactory Affinity",
          title: "Find the closest Oriental alternative",
          description:
            "Compare any niche or designer fragrance against leading Middle Eastern houses (Lattafa, Armaf, Rasasi, Afnan, Swiss Arabian…). Filter directly by concentration: Extrait de Parfum, EDP Intense, Elixir, or Attar.",
          highlights: [
            "Olfactory DNA similarity score (accords + pyramid)",
            "Longevity & sillage deltas vs. the reference fragrance",
            "Community-validated badges across 9,562 pairs",
          ],
          cta: "View a live matchup",
        },
        {
          ...SAAS_PILLARS_FR[1],
          badge: "AI Predictive Analysis",
          title: "Predict longevity & sillage before buying",
          description:
            "Stop blind-buying in the dark: our olfactory AI analyzes accords, notes, and concentration to estimate longevity, projection, and ideal season — explaining the exact role of every ingredient.",
          highlights: [
            "Predictions across 140k perfumes and custom formulas",
            "Note-by-note impact on longevity (+ / -)",
            "Complete wearing guide: seasons, Day/Night & value",
          ],
          cta: "Open AI Studio",
        },
        {
          ...SAAS_PILLARS_FR[2],
          badge: "Private Personal Space",
          title: "Curate your Olfactory Wardrobe",
          description:
            "Organize your owned bottles, wishlist, and saved Oriental alternative comparisons in an encrypted personal vault synced across all your devices.",
          highlights: [
            "Structured collection (Favorite, Owned, Wishlist, Tested)",
            "Save your favorite olfactory comparisons",
            "Liquid Glass ambiance tailored to your signature family",
          ],
          cta: "Create my Wardrobe",
        },
      ]
    : SAAS_PILLARS_FR;

  const workflowSteps = isEn
    ? [
        {
          step: "Step 01",
          title: "Pick a fragrance",
          detail:
            "Search an iconic scent (e.g., Althaïr, Aventus, Tobacco Vanille) or filter all 140,237 references by olfactory style.",
          icon: Search,
        },
        {
          step: "Step 02",
          title: "Filter Oriental alternatives",
          detail:
            "Target an Extrait de Parfum or Eau de Parfum, inspect shared notes, and compare Longevity & Sillage verdicts.",
          icon: Compass,
        },
        {
          step: "Step 03",
          title: "Verify with AI & save",
          detail:
            "Explore the skin evolution timeline, house story, and note-level impact, then save the bottle to your Wardrobe.",
          icon: Sparkles,
        },
      ]
    : WORKFLOW_STEPS_FR;

  return (
    <>
      {/* 3. LES 3 PILIERS DU SAAS — WHAT MIR'AT OUD DOES */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-2xl mb-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
            {isEn ? "Why Mir'at Oud" : "Pourquoi Mir'at Oud"}
          </p>
          <TextReveal as="h2" className="font-display mt-1 text-3xl sm:text-5xl font-medium text-white">
            {isEn
              ? "Olfactory intelligence unified in one platform"
              : "L'intelligence olfactive réunie dans un seul SaaS"}
          </TextReveal>
          <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
            {isEn
              ? "No more endless tabs and conflicting opinions: discover, compare, and validate every Oriental fragrance with verified data and transparent AI."
              : "Fini les dizaines d'onglets et les avis contradictoires : découvrez, comparez et validez chaque parfum oriental sur des données vérifiées et une intelligence artificielle transparente."}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {saasPillars.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <Reveal key={pillar.num} delay={idx * 0.08} className="h-full">
                <TiltSpotlightCard maxTilt={3.8} className="h-full rounded-[26px]">
                  <div className="neo-visual-card group flex h-full flex-col justify-between">
                    {/* Top Editorial Visual with Soft Shadow Overlay */}
                    <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pillar.image}
                        alt={pillar.imageAlt}
                        loading="lazy"
                        className="css-scroll-parallax h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090c14] via-[#090c14]/25 to-transparent"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.45)]"
                      />

                      {/* Floating Pillar Badge & Icon */}
                      <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-300/40 bg-[#090c14]/65 text-amber-200 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
                          <Icon className="h-4.5 w-4.5" />
                        </span>
                        <span className="rounded-full border border-white/15 bg-[#090c14]/65 px-3 py-1 font-display text-lg italic text-amber-200/90 backdrop-blur-xl">
                          {pillar.num}
                        </span>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="flex flex-1 flex-col justify-between gap-6 p-6 sm:p-7 pt-4">
                      <div className="space-y-3.5">
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
                            {pillar.badge}
                          </span>
                          <h3 className="font-display mt-1 text-2xl sm:text-[26px] font-medium leading-tight text-white">
                            {pillar.title}
                          </h3>
                        </div>

                        <p className="text-sm leading-relaxed text-slate-300">{pillar.description}</p>

                        <ul className="space-y-2 pt-1">
                          {pillar.highlights.map((item) => (
                            <li key={item} className="flex items-start gap-2 text-xs text-slate-200">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-300 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <Link
                        href={pillar.href}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 hover:text-amber-100 border-t border-white/[0.08] pt-4 transition-colors"
                      >
                        {pillar.cta}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                      </Link>
                    </div>
                  </div>
                </TiltSpotlightCard>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* 4. COMMENT ÇA MARCHE (3 STEPS) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <Reveal>
          <GlassCard padding="lg" className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300/90">
                  {isEn ? "30-second journey" : "Parcours en 30 secondes"}
                </p>
                <TextReveal as="h2" className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
                  {isEn ? "How does Mir'at Oud work?" : "Comment fonctionne Mir'at Oud ?"}
                </TextReveal>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                <ShieldCheck className="h-4 w-4 text-emerald-300" />
                {isEn
                  ? "Free catalog access • Free account for Wardrobe"
                  : "Accès libre au catalogue • Compte gratuit pour la Garde-Robe"}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {workflowSteps.map((st, idx) => {
                const Icon = st.icon;
                return (
                  <Reveal key={st.step} delay={idx * 0.08}>
                    <div className="glass-capsule h-full rounded-2xl p-5 space-y-3 transition-colors hover:border-amber-300/35">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-300">
                          {st.step}
                        </span>
                        <Icon className="h-4 w-4 text-amber-200/80" />
                      </div>
                      <h3 className="font-display text-2xl font-medium text-white">{st.title}</h3>
                      <p className="text-xs leading-relaxed text-slate-300">{st.detail}</p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </GlassCard>
        </Reveal>
      </section>
    </>
  );
}
