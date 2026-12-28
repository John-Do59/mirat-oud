"use client";

import React from "react";
import { motion } from "framer-motion";
import type { StageParallaxTransforms } from "./useStageParallax";

export interface OrbitIngredientVisual {
  src: string;
  label: string;
  top: string;
  left: string;
  sizePx: number;
  depth: "front" | "mid" | "back";
  floatVariant: "a" | "b";
  rotateDeg: number;
}

interface OrbitingIngredientsLayerProps {
  items: OrbitIngredientVisual[];
  parallax: StageParallaxTransforms;
  keyPrefix: string;
  loading?: "eager" | "lazy";
  animatedExit?: boolean;
}

const STAGE_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Shared 3-depth-plane orbiting raw ingredient layer used by both the Homepage
 * `CinematicFragranceShowcase` and all 140,237 `/parfum/[id]` `PerfumeFloatingStage` views.
 */
export function OrbitingIngredientsLayer({
  items,
  parallax,
  keyPrefix,
  loading = "lazy",
  animatedExit = false,
}: OrbitingIngredientsLayerProps) {
  const { prefersReducedMotion, frontX, frontY, midX, midY, backX, backY } = parallax;

  return (
    <div className="pointer-events-none absolute inset-0">
      {items.map((ing, idx) => {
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
              ? "blur(0.5px) drop-shadow(0 16px 22px rgba(0,0,0,0.72))"
              : ing.depth === "back"
                ? "blur(2px) drop-shadow(0 11px 16px rgba(0,0,0,0.62))"
                : "drop-shadow(0 14px 20px rgba(0,0,0,0.7))",
        };

        return (
          <motion.div
            key={`${keyPrefix}-${ing.src}-${idx}`}
            style={prefersReducedMotion ? baseStyle : { ...baseStyle, x: xVal, y: yVal }}
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.5, rotate: ing.rotateDeg - 16 }
            }
            animate={{
              opacity: ing.depth === "back" ? 0.72 : 0.96,
              scale: 1,
              rotate: ing.rotateDeg,
            }}
            exit={
              animatedExit
                ? prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.52, rotate: ing.rotateDeg + 14 }
                : undefined
            }
            transition={{
              duration: 0.6,
              delay: prefersReducedMotion ? 0 : 0.06 * idx,
              ease: STAGE_EASE,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ing.src}
              alt={ing.label}
              width={ing.sizePx}
              height={ing.sizePx}
              loading={loading}
              style={{ width: ing.sizePx, height: ing.sizePx }}
              className={`object-contain ${
                ing.floatVariant === "a" ? "animate-float-ingredient-a" : "animate-float-ingredient-b"
              }`}
            />
          </motion.div>
        );
      })}
    </div>
  );
}
