"use client";

import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ChevronDown, ChevronUp, Clock, Sparkles, Star, Wind } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { OlfactoryFamily } from "@/lib/types";
import { SHOWCASE_SIGNATURES } from "@/lib/showcaseSignatures";
import { useStageParallax } from "@/components/motion/useStageParallax";
import {
  OrbitingIngredientsLayer,
  type OrbitIngredientVisual,
} from "@/components/motion/OrbitingIngredientsLayer";

interface CinematicFragranceShowcaseProps {
  locale: AppLocale;
  onActiveFamilyChange?: (family: OlfactoryFamily) => void;
}

const STAGE_EASE = [0.22, 1, 0.36, 1] as const;

export function CinematicFragranceShowcase({
  locale,
  onActiveFamilyChange,
}: CinematicFragranceShowcaseProps) {
  const isEn = locale === "en";
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const active = SHOWCASE_SIGNATURES[activeIndex];
  const parallax = useStageParallax(stageRef, "hero");
  const { prefersReducedMotion } = parallax;

  const activeIngredients: OrbitIngredientVisual[] = useMemo(
    () =>
      active.ingredients.map((ing) => ({
        src: ing.src,
        label: isEn ? ing.labelEn : ing.labelFr,
        top: ing.top,
        left: ing.left,
        sizePx: ing.sizePx,
        depth: ing.depth,
        floatVariant: ing.floatVariant,
        rotateDeg: ing.rotateDeg,
      })),
    [active, isEn]
  );

  function selectIndex(idx: number) {
    const normalized = (idx + SHOWCASE_SIGNATURES.length) % SHOWCASE_SIGNATURES.length;
    setActiveIndex(normalized);
    onActiveFamilyChange?.(SHOWCASE_SIGNATURES[normalized].family);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      selectIndex(activeIndex + 1);
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      selectIndex(activeIndex - 1);
    }
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    touchStartXRef.current = event.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    if (touchStartXRef.current === null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) > 48) {
      selectIndex(delta < 0 ? activeIndex + 1 : activeIndex - 1);
    }
  }

  return (
    <section
      aria-label={isEn ? "Oriental Signatures Showcase" : "Vitrine des Signatures Orientales"}
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14"
    >
      <div
        ref={stageRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerMove={parallax.handlePointerMove}
        onPointerLeave={parallax.handlePointerLeave}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="neo-visual-card relative overflow-hidden rounded-[28px] sm:rounded-[36px] border border-amber-300/25 bg-[#07060a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/75"
      >
        {/* 1. Morphing Atmospheric Backdrop */}
        <AnimatePresence mode="sync">
          <motion.div
            key={`bg-${active.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.65, ease: "easeOut" }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.backdropAsset}
              alt=""
              loading="lazy"
              className="css-scroll-parallax h-full w-full object-cover object-center opacity-32 scale-105"
            />
            <div className="absolute inset-0" style={{ background: active.radialGradient }} />
            <div
              className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[95px] opacity-55"
              style={{ backgroundColor: active.glowColor }}
            />
          </motion.div>
        </AnimatePresence>

        {/* Giant Editorial Watermark Behind the Bottle */}
        <motion.div
          aria-hidden="true"
          style={prefersReducedMotion ? undefined : { x: parallax.watermarkX }}
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center overflow-hidden select-none"
        >
          <AnimatePresence mode="wait">
            <motion.span
              key={`wm-${active.id}`}
              initial={prefersReducedMotion ? { opacity: 0.08 } : { opacity: 0, y: 24 }}
              animate={{ opacity: 0.075, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -20 }}
              transition={{ duration: 0.5, ease: STAGE_EASE }}
              className="font-display whitespace-nowrap text-[84px] sm:text-[138px] lg:text-[184px] font-semibold tracking-[0.12em] text-white"
            >
              {active.watermark}
            </motion.span>
          </AnimatePresence>
        </motion.div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060509]/90 via-transparent to-[#060509]/45"
        />

        {/* Top Bar Inside Stage */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-6 pt-6 sm:px-9 sm:pt-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-black/45 px-3.5 py-1.5 backdrop-blur-xl">
            <Sparkles aria-hidden={true} className="h-3.5 w-3.5 text-amber-300" />
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-200">
              {isEn ? "Oriental Signatures" : "Signatures Orientales"}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-300/90 tabular-nums">
            <span className="hidden sm:inline text-slate-400">
              {isEn ? "Switch signature" : "Changer de signature"}
            </span>
            <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-1 font-semibold text-amber-200 backdrop-blur-md">
              0{activeIndex + 1} / 0{SHOWCASE_SIGNATURES.length}
            </span>
          </div>
        </div>

        {/* Main 3-Column Cinematic Grid */}
        <div className="relative z-20 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 px-6 pb-7 pt-4 sm:px-9 sm:pb-9 lg:min-h-[540px]">
          {/* LEFT: Editorial Fragrance Identity + Scores + CTA + Pyramid */}
          <div className="lg:col-span-4 order-2 lg:order-1 flex flex-col justify-between space-y-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={`info-${active.id}`}
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
                transition={{ duration: 0.42, ease: STAGE_EASE }}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/maisons/${active.houseSlug}`}
                    className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300 hover:text-amber-200 transition-colors"
                  >
                    {active.house}
                  </Link>
                  <span className="text-white/25">•</span>
                  <span className="rounded-full border border-white/18 bg-white/[0.07] px-2.5 py-0.5 text-[10px] font-medium text-slate-200 backdrop-blur-md">
                    {active.concentration}
                  </span>
                </div>

                <h2 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-medium leading-[1.06] text-white drop-shadow-[0_6px_22px_rgba(0,0,0,0.75)]">
                  {active.name}
                </h2>

                <p className="text-xs sm:text-sm leading-relaxed text-slate-200/90 max-w-md">
                  {isEn ? active.taglineEn : active.taglineFr}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1 tabular-nums text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/14 bg-black/45 px-3 py-1.5 text-slate-100 backdrop-blur-md">
                    <Star aria-hidden={true} className="h-3.5 w-3.5 text-amber-400" />
                    <strong className="text-white">{active.rating}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/14 bg-black/45 px-3 py-1.5 text-slate-100 backdrop-blur-md">
                    <Clock aria-hidden={true} className="h-3.5 w-3.5 text-amber-300" />
                    <span>{isEn ? "Longevity" : "Tenue"}</span>
                    <strong className="text-white">{active.longevity}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/14 bg-black/45 px-3 py-1.5 text-slate-100 backdrop-blur-md">
                    <Wind aria-hidden={true} className="h-3.5 w-3.5 text-sky-300" />
                    <span>Sillage</span>
                    <strong className="text-white">{active.sillage}</strong>
                  </span>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/parfum/${active.id}`}
                    className="luxury-btn-feedback inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 px-5 py-2.5 text-xs sm:text-sm font-semibold text-slate-950 shadow-[0_0_32px_-4px_rgba(245,158,11,0.7)] hover:from-amber-200 hover:to-amber-400"
                  >
                    {isEn ? "Explore & find alternatives" : "Analyser & trouver les dupes"}
                    <ArrowRight aria-hidden={true} className="h-4 w-4" />
                  </Link>
                </div>

                <div className="mt-4 rounded-2xl border border-white/12 bg-black/45 p-3.5 backdrop-blur-xl space-y-1.5 text-[11px]">
                  <p className="text-slate-300">
                    <span className="font-semibold uppercase tracking-[0.14em] text-amber-300/95 mr-1.5">
                      {isEn ? "Top:" : "Tête :"}
                    </span>
                    {isEn ? active.topNotesEn : active.topNotesFr}
                  </p>
                  <p className="text-slate-300">
                    <span className="font-semibold uppercase tracking-[0.14em] text-amber-300/95 mr-1.5">
                      {isEn ? "Heart:" : "Cœur :"}
                    </span>
                    {isEn ? active.heartNotesEn : active.heartNotesFr}
                  </p>
                  <p className="text-slate-300">
                    <span className="font-semibold uppercase tracking-[0.14em] text-amber-300/95 mr-1.5">
                      {isEn ? "Base:" : "Fond :"}
                    </span>
                    {isEn ? active.baseNotesEn : active.baseNotesFr}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* CENTER: Levitating Flacon + Shared Orbiting RGBA Ingredients Layer */}
          <div className="lg:col-span-5 order-1 lg:order-2 relative flex items-center justify-center min-h-[340px] sm:min-h-[430px] lg:min-h-[480px] select-none">
            <AnimatePresence mode="wait">
              <motion.div
                key={`ing-${active.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.35 }}
                className="pointer-events-none absolute inset-0"
              >
                <OrbitingIngredientsLayer
                  items={activeIngredients}
                  parallax={parallax}
                  keyPrefix={active.id}
                  loading="lazy"
                  animatedExit
                />
              </motion.div>
            </AnimatePresence>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-6 h-8 w-52 rounded-full blur-xl opacity-75 transition-colors duration-700"
              style={{ backgroundColor: active.glowColor }}
            />

            <motion.div
              style={
                prefersReducedMotion
                  ? undefined
                  : {
                      x: parallax.bottleX,
                      y: parallax.bottleY,
                      rotateX: parallax.bottleRotateX,
                      rotateY: parallax.bottleRotateY,
                      transformPerspective: 1000,
                    }
              }
              className="relative z-20 flex items-center justify-center"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`bottle-${active.id}`}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 0, y: 34, scale: 0.88, rotate: -5 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -26, scale: 0.9, rotate: 5 }
                  }
                  transition={{ duration: 0.55, ease: STAGE_EASE }}
                  className="animate-float-bottle"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={active.bottleAsset}
                    alt={`${active.name} — ${active.house} (${isEn ? active.familyLabelEn : active.familyLabelFr})`}
                    width={310}
                    height={400}
                    className="h-[260px] sm:h-[330px] lg:h-[380px] w-auto object-contain drop-shadow-[0_28px_46px_rgba(0,0,0,0.85)]"
                  />
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>

          {/* RIGHT: Vertical Signature Rail + Graduated Dial (Desktop) / Horizontal Snap Strip (Mobile) */}
          <div className="lg:col-span-3 order-3 flex flex-col gap-3">
            <div className="hidden lg:flex items-center gap-3">
              <div className="flex flex-col items-center justify-between self-stretch py-3">
                <button
                  type="button"
                  onClick={() => selectIndex(activeIndex - 1)}
                  aria-label={isEn ? "Previous signature" : "Signature précédente"}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-slate-300 hover:border-amber-300/50 hover:text-amber-200 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80"
                >
                  <ChevronUp aria-hidden={true} className="h-3.5 w-3.5" />
                </button>
                <div
                  aria-hidden="true"
                  className="relative my-2 flex flex-1 flex-col items-center justify-around"
                >
                  <span className="absolute inset-y-0 w-px bg-white/15" />
                  {SHOWCASE_SIGNATURES.map((sig, idx) => (
                    <span
                      key={sig.id}
                      className={`relative z-10 rounded-full transition-all duration-300 ${
                        idx === activeIndex
                          ? "h-3 w-3 bg-amber-300 shadow-[0_0_12px_rgba(245,190,66,0.95)]"
                          : "h-1.5 w-1.5 bg-white/35"
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => selectIndex(activeIndex + 1)}
                  aria-label={isEn ? "Next signature" : "Signature suivante"}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-slate-300 hover:border-amber-300/50 hover:text-amber-200 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80"
                >
                  <ChevronDown aria-hidden={true} className="h-3.5 w-3.5" />
                </button>
              </div>

              <div
                role="tablist"
                aria-label={isEn ? "Featured Oriental fragrances" : "Fragrances orientales phares"}
                className="flex-1 space-y-1.5"
              >
                {SHOWCASE_SIGNATURES.map((sig, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={sig.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      onClick={() => selectIndex(idx)}
                      className={`group flex w-full items-center gap-2.5 rounded-2xl border px-2.5 py-1.5 text-left cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 ${
                        isCurrent
                          ? "border-amber-300/55 bg-white/[0.12] shadow-[0_12px_28px_-10px_rgba(0,0,0,0.8)] backdrop-blur-xl"
                          : "border-white/10 bg-black/35 hover:border-white/25 hover:bg-white/[0.07] backdrop-blur-md"
                      }`}
                    >
                      <div className="flex h-9 w-8 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-black/50 p-0.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sig.bottleAsset}
                          alt=""
                          aria-hidden="true"
                          width={28}
                          height={34}
                          loading="lazy"
                          className={`h-8 w-auto object-contain transition-transform duration-300 ${
                            isCurrent ? "scale-110" : "opacity-80 group-hover:scale-105"
                          }`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-xs font-semibold transition-colors ${
                            isCurrent ? "text-amber-200" : "text-slate-100 group-hover:text-white"
                          }`}
                        >
                          {sig.shortName}
                        </p>
                        <p className="truncate text-[10px] text-slate-400">{sig.house}</p>
                      </div>
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor: isCurrent ? sig.accentHex : "rgba(255,255,255,0.22)",
                          boxShadow: isCurrent ? `0 0 10px ${sig.accentHex}` : "none",
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              role="tablist"
              aria-label={isEn ? "Featured Oriental fragrances" : "Fragrances orientales phares"}
              className="showcase-snap-rail flex lg:hidden items-center gap-2.5 overflow-x-auto pb-1"
            >
              {SHOWCASE_SIGNATURES.map((sig, idx) => {
                const isCurrent = idx === activeIndex;
                return (
                  <button
                    key={sig.id}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    onClick={() => selectIndex(idx)}
                    className={`showcase-snap-item flex shrink-0 items-center gap-2.5 rounded-2xl border px-3 py-2 text-left cursor-pointer transition-all ${
                      isCurrent
                        ? "border-amber-300/60 bg-white/[0.14] backdrop-blur-xl"
                        : "border-white/12 bg-black/45 backdrop-blur-md"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sig.bottleAsset}
                      alt=""
                      aria-hidden="true"
                      width={24}
                      height={32}
                      loading="lazy"
                      className="h-8 w-auto object-contain"
                    />
                    <div>
                      <p className={`text-xs font-semibold ${isCurrent ? "text-amber-200" : "text-white"}`}>
                        {sig.shortName}
                      </p>
                      <p className="text-[10px] text-slate-400">{sig.house}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
