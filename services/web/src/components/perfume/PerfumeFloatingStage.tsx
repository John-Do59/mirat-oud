"use client";

import React, { useMemo, useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { Crown } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { OlfactoryFamily, OlfactoryPyramid } from "@/lib/types";
import { getFamilyLabel, getFamilyTag, getOlfactoryTheme } from "@/lib/olfactory";
import { selectOrbitIngredientsForPerfume } from "@/lib/ingredientAssets";

interface PerfumeFloatingStageProps {
  perfumeName: string;
  brandName: string;
  family: OlfactoryFamily;
  isOriental: boolean;
  pyramid: OlfactoryPyramid;
  locale: AppLocale;
}

const FAMILY_STAGE_GRADIENTS: Record<OlfactoryFamily, { radial: string; glow: string }> = {
  amber_oriental: {
    radial:
      "radial-gradient(ellipse 80% 80% at 50% 48%, rgba(168, 102, 20, 0.48) 0%, rgba(36, 20, 10, 0.88) 54%, rgba(7, 6, 10, 0.98) 100%)",
    glow: "rgba(251, 191, 36, 0.42)",
  },
  gourmand: {
    radial:
      "radial-gradient(ellipse 80% 80% at 50% 48%, rgba(162, 46, 24, 0.56) 0%, rgba(56, 16, 14, 0.88) 52%, rgba(9, 6, 10, 0.98) 100%)",
    glow: "rgba(245, 158, 11, 0.42)",
  },
  woody_spicy: {
    radial:
      "radial-gradient(ellipse 80% 80% at 50% 48%, rgba(134, 54, 22, 0.50) 0%, rgba(30, 17, 18, 0.88) 54%, rgba(8, 7, 12, 0.98) 100%)",
    glow: "rgba(251, 146, 60, 0.38)",
  },
  floral_powdery: {
    radial:
      "radial-gradient(ellipse 80% 80% at 50% 48%, rgba(146, 28, 86, 0.48) 0%, rgba(42, 14, 34, 0.88) 54%, rgba(10, 7, 13, 0.98) 100%)",
    glow: "rgba(244, 114, 182, 0.36)",
  },
  fresh_citrus: {
    radial:
      "radial-gradient(ellipse 80% 80% at 50% 48%, rgba(14, 98, 142, 0.48) 0%, rgba(12, 26, 44, 0.88) 54%, rgba(7, 9, 15, 0.98) 100%)",
    glow: "rgba(56, 189, 248, 0.36)",
  },
};

const BOTTLE_ASSETS: Record<OlfactoryFamily, string> = {
  amber_oriental: "/bottles/amber_oriental.webp",
  woody_spicy: "/bottles/woody_spicy.webp",
  floral_powdery: "/bottles/floral_powdery.webp",
  fresh_citrus: "/bottles/fresh_citrus.webp",
  gourmand: "/bottles/gourmand.webp",
};

/**
 * Interactive floating bottle chamber deployed across all 140,237 `/parfum/[id]` pages.
 * Automatically resolves up to 5 detached RGBA raw ingredients from the perfume's real
 * Top / Heart / Base notes and animates them in 3 parallax depth-of-field planes around
 * the levitating luxury flacon (zero React re-renders on pointer move, GPU-composited).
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
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const theme = getOlfactoryTheme(family);
  const palette = FAMILY_STAGE_GRADIENTS[family] ?? FAMILY_STAGE_GRADIENTS.amber_oriental;
  const bottleSrc = BOTTLE_ASSETS[family] ?? BOTTLE_ASSETS.amber_oriental;

  const orbitIngredients = useMemo(
    () => selectOrbitIngredientsForPerfume(pyramid, family, locale, 5),
    [pyramid, family, locale]
  );

  // Smooth spring pointer parallax (compositor-only transforms)
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 22, mass: 0.65 });
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 22, mass: 0.65 });

  const bottleX = useTransform(smoothX, [-1, 1], [-10, 10]);
  const bottleY = useTransform(smoothY, [-1, 1], [-8, 8]);
  const bottleRotateY = useTransform(smoothX, [-1, 1], [-7, 7]);
  const bottleRotateX = useTransform(smoothY, [-1, 1], [5, -5]);

  const frontX = useTransform(smoothX, [-1, 1], [-24, 24]);
  const frontY = useTransform(smoothY, [-1, 1], [-18, 18]);

  const midX = useTransform(smoothX, [-1, 1], [-14, 14]);
  const midY = useTransform(smoothY, [-1, 1], [-10, 10]);

  const backX = useTransform(smoothX, [-1, 1], [10, -10]);
  const backY = useTransform(smoothY, [-1, 1], [8, -8]);

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (prefersReducedMotion || event.pointerType === "touch") return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    pointerX.set(Math.max(-1, Math.min(1, nx)));
    pointerY.set(Math.max(-1, Math.min(1, ny)));
  }

  function handlePointerLeave() {
    pointerX.set(0);
    pointerY.set(0);
  }

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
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

      {/* Center Floating Flacon + Dynamic Real Orbiting Ingredients */}
      <div className="relative z-10 my-2 flex min-h-[265px] items-center justify-center select-none">
        {/* Orbiting Detached RGBA Ingredients from THIS Perfume's Pyramid */}
        <div className="pointer-events-none absolute inset-0">
          {orbitIngredients.map((ing, idx) => {
            const xVal = ing.depth === "front" ? frontX : ing.depth === "mid" ? midX : backX;
            const yVal = ing.depth === "front" ? frontY : ing.depth === "mid" ? midY : backY;
            const zIndex = ing.depth === "front" ? 30 : ing.depth === "mid" ? 15 : 5;
            const baseStyle: React.CSSProperties = {
              top: ing.top,
              left: ing.left,
              zIndex,
              opacity: ing.depth === "back" ? 0.72 : 0.96,
              filter:
                ing.depth === "front"
                  ? "blur(0.4px) drop-shadow(0 14px 20px rgba(0,0,0,0.75))"
                  : ing.depth === "back"
                    ? "blur(1.8px) drop-shadow(0 10px 14px rgba(0,0,0,0.65))"
                    : "drop-shadow(0 12px 18px rgba(0,0,0,0.72))",
            };

            return (
              <motion.div
                key={`${ing.src}-${idx}`}
                style={prefersReducedMotion ? baseStyle : { ...baseStyle, x: xVal, y: yVal }}
                initial={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 0, scale: 0.55, rotate: ing.rotateDeg - 14 }
                }
                animate={{
                  opacity: ing.depth === "back" ? 0.72 : 0.96,
                  scale: 1,
                  rotate: ing.rotateDeg,
                }}
                transition={{
                  duration: 0.65,
                  delay: prefersReducedMotion ? 0 : 0.08 * idx,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ing.src}
                  alt={ing.label}
                  width={ing.sizePx}
                  height={ing.sizePx}
                  loading="eager"
                  style={{ width: ing.sizePx, height: ing.sizePx }}
                  className={`object-contain ${
                    ing.floatVariant === "a"
                      ? "animate-float-ingredient-a"
                      : "animate-float-ingredient-b"
                  }`}
                />
              </motion.div>
            );
          })}
        </div>

        {/* Pedestal Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 h-6 w-36 rounded-full blur-xl opacity-80"
          style={{ backgroundColor: palette.glow }}
        />

        {/* Levitating Luxury Flacon */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : {
                  x: bottleX,
                  y: bottleY,
                  rotateX: bottleRotateX,
                  rotateY: bottleRotateY,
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

      {/* Bottom Arabic Calligraphy + Active Orbiting Note Pills */}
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
