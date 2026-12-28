"use client";

import React, { useMemo, useRef } from "react";
import { motion } from "framer-motion";
import { Crown } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { OlfactoryFamily, OlfactoryPyramid } from "@/lib/types";
import {
  FAMILY_STAGE_PALETTES,
  getBottleAssetPath,
  getFamilyLabel,
  getFamilyTag,
  getOlfactoryTheme,
} from "@/lib/olfactory";
import { selectOrbitIngredientsForPerfume } from "@/lib/ingredientAssets";
import { useStageParallax } from "@/components/motion/useStageParallax";
import { OrbitingIngredientsLayer } from "@/components/motion/OrbitingIngredientsLayer";

interface PerfumeFloatingStageProps {
  perfumeName: string;
  brandName: string;
  family: OlfactoryFamily;
  isOriental: boolean;
  pyramid: OlfactoryPyramid;
  locale: AppLocale;
}

/**
 * Interactive floating bottle chamber deployed across all 140,237 `/parfum/[id]` pages.
 * Reuses `useStageParallax`, `OrbitingIngredientsLayer`, `getBottleAssetPath`, and
 * `FAMILY_STAGE_PALETTES` (zero duplicated parallax/palette logic).
 */
export function PerfumeFloatingStage({
  perfumeName,
  brandName,
  family,
  isOriental,
  pyramid,
  locale,
}: PerfumeFloatingStageProps) {
  const isEn = locale === "en";
  const stageRef = useRef<HTMLDivElement | null>(null);
  const theme = getOlfactoryTheme(family);
  const palette = FAMILY_STAGE_PALETTES[family] ?? FAMILY_STAGE_PALETTES.amber_oriental;
  const bottleSrc = getBottleAssetPath(family);

  const orbitIngredients = useMemo(
    () => selectOrbitIngredientsForPerfume(pyramid, family, locale, 5),
    [pyramid, family, locale]
  );

  const parallax = useStageParallax(stageRef, "compact");

  return (
    <div
      ref={stageRef}
      onPointerMove={parallax.handlePointerMove}
      onPointerLeave={parallax.handlePointerLeave}
      className="neo-visual-card relative flex flex-col justify-between overflow-hidden rounded-3xl border border-amber-300/25 bg-[#07060a] p-5 sm:p-6 min-h-[420px]"
    >
      {/* Atmospheric Family Macro Backdrop + Radial Chromatic Lighting */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={theme.macroAsset}
          alt=""
          loading="eager"
          className="h-full w-full object-cover object-center opacity-28 scale-105"
        />
        <div className="absolute inset-0" style={{ background: palette.radial }} />
        <div
          className="absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[72px] opacity-60"
          style={{ backgroundColor: palette.glow }}
        />
      </div>

      {/* Top Badges */}
      <div className="relative z-20 flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold backdrop-blur-md"
          style={{
            backgroundColor: "rgba(8, 7, 12, 0.68)",
            border: `1px solid ${theme.badgeBorder}`,
            color: "#fde68a",
          }}
        >
          {getFamilyLabel(theme, locale)}
        </span>
        {isOriental && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/45 bg-amber-500/20 px-2.5 py-1 text-[10px] font-semibold text-amber-100 backdrop-blur-md">
            <Crown aria-hidden={true} className="h-3 w-3" />
            {isEn ? "Oriental House" : "Maison Orientale"}
          </span>
        )}
      </div>

      {/* Center Floating Flacon + Shared Dynamic Orbiting Ingredients */}
      <div className="relative z-10 my-2 flex min-h-[265px] items-center justify-center select-none">
        <OrbitingIngredientsLayer
          items={orbitIngredients}
          parallax={parallax}
          keyPrefix={perfumeName}
          loading="eager"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 h-6 w-36 rounded-full blur-xl opacity-80"
          style={{ backgroundColor: palette.glow }}
        />

        <motion.div
          style={
            parallax.prefersReducedMotion
              ? undefined
              : {
                  x: parallax.bottleX,
                  y: parallax.bottleY,
                  rotateX: parallax.bottleRotateX,
                  rotateY: parallax.bottleRotateY,
                  transformPerspective: 900,
                }
          }
          className="relative z-20 flex items-center justify-center"
        >
          <div className="animate-float-bottle">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bottleSrc}
              alt={`${perfumeName} — ${brandName}`}
              width={185}
              height={240}
              fetchPriority="high"
              className="h-[225px] sm:h-[245px] w-auto object-contain drop-shadow-[0_24px_38px_rgba(0,0,0,0.88)]"
            />
          </div>
        </motion.div>
      </div>

      {/* Bottom Active Orbiting Note Pills + Arabic Family Calligraphy */}
      <div className="relative z-20 space-y-2.5 text-center pt-1">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {orbitIngredients.slice(0, 4).map((ing, idx) => (
            <span
              key={`pill-${ing.label}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/14 bg-black/50 px-2.5 py-0.5 text-[10px] font-medium text-slate-100 backdrop-blur-md"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ing.src}
                alt=""
                aria-hidden="true"
                width={14}
                height={14}
                className="h-3.5 w-3.5 object-contain"
              />
              <span className="truncate max-w-[105px]">{ing.label}</span>
            </span>
          ))}
        </div>

        <div className="space-y-0.5">
          <p lang="ar" dir="rtl" className="font-arabic text-arabic-gold text-2xl leading-snug">
            {theme.arabicAccent}
          </p>
          <p className="text-[11px] tracking-wide text-slate-300/85">
            {getFamilyTag(theme, locale)}
          </p>
        </div>
      </div>
    </div>
  );
}
