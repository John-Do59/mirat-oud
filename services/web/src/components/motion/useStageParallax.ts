"use client";

import type React from "react";
import {
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";

export interface StageParallaxTransforms {
  prefersReducedMotion: boolean;
  bottleX: MotionValue<number>;
  bottleY: MotionValue<number>;
  bottleRotateX: MotionValue<number>;
  bottleRotateY: MotionValue<number>;
  frontX: MotionValue<number>;
  frontY: MotionValue<number>;
  midX: MotionValue<number>;
  midY: MotionValue<number>;
  backX: MotionValue<number>;
  backY: MotionValue<number>;
  watermarkX: MotionValue<number>;
  handlePointerMove: (event: React.PointerEvent<HTMLElement>) => void;
  handlePointerLeave: () => void;
}

const PRESETS = {
  hero: {
    bottleX: 14,
    bottleY: 10,
    frontX: 34,
    frontY: 24,
    midX: 20,
    midY: 14,
    backX: 14,
    backY: 10,
    watermarkX: 12,
    stiffness: 110,
    damping: 20,
  },
  compact: {
    bottleX: 10,
    bottleY: 8,
    frontX: 24,
    frontY: 18,
    midX: 14,
    midY: 10,
    backX: 10,
    backY: 8,
    watermarkX: 8,
    stiffness: 120,
    damping: 22,
  },
} as const;

/**
 * Reusable pointer-driven 2.5D parallax hook (zero React re-renders on pointer move).
 * Drives multi-depth motion values (`front`, `mid`, `back`, `bottle`, `watermark`) on
 * the GPU compositor and automatically disables motion on touch pointers or when
 * `prefers-reduced-motion: reduce` is enabled.
 */
export function useStageParallax(
  containerRef: React.RefObject<HTMLElement | null>,
  preset: "hero" | "compact" = "hero"
): StageParallaxTransforms {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const cfg = PRESETS[preset];

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: cfg.stiffness, damping: cfg.damping, mass: 0.62 });
  const smoothY = useSpring(pointerY, { stiffness: cfg.stiffness, damping: cfg.damping, mass: 0.62 });

  const bottleX = useTransform(smoothX, [-1, 1], [-cfg.bottleX, cfg.bottleX]);
  const bottleY = useTransform(smoothY, [-1, 1], [-cfg.bottleY, cfg.bottleY]);
  const bottleRotateY = useTransform(smoothX, [-1, 1], [-7, 7]);
  const bottleRotateX = useTransform(smoothY, [-1, 1], [5, -5]);

  const frontX = useTransform(smoothX, [-1, 1], [-cfg.frontX, cfg.frontX]);
  const frontY = useTransform(smoothY, [-1, 1], [-cfg.frontY, cfg.frontY]);

  const midX = useTransform(smoothX, [-1, 1], [-cfg.midX, cfg.midX]);
  const midY = useTransform(smoothY, [-1, 1], [-cfg.midY, cfg.midY]);

  const backX = useTransform(smoothX, [-1, 1], [cfg.backX, -cfg.backX]);
  const backY = useTransform(smoothY, [-1, 1], [cfg.backY, -cfg.backY]);

  const watermarkX = useTransform(smoothX, [-1, 1], [cfg.watermarkX, -cfg.watermarkX]);

  function handlePointerMove(event: React.PointerEvent<HTMLElement>) {
    if (prefersReducedMotion || event.pointerType === "touch") return;
    const rect = containerRef.current?.getBoundingClientRect();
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

  return {
    prefersReducedMotion,
    bottleX,
    bottleY,
    bottleRotateX,
    bottleRotateY,
    frontX,
    frontY,
    midX,
    midY,
    backX,
    backY,
    watermarkX,
    handlePointerMove,
    handlePointerLeave,
  };
}
