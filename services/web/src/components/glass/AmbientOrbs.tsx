"use client";

import React from "react";
import type { OlfactoryFamily } from "@/lib/types";
import { getOlfactoryTheme } from "@/lib/olfactory";

interface AmbientOrbsProps {
  family?: OlfactoryFamily | null;
}

/**
 * Zero-jank GPU-friendly ambient olfactory orbs using pure radial gradients
 * (visually identical to 160px blurred orbs without continuous GPU filter repaints).
 */
export function AmbientOrbs({ family = "amber_oriental" }: AmbientOrbsProps) {
  const theme = getOlfactoryTheme(family);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Primary luminous top-left orb */}
      <div
        className="absolute -top-48 -left-32 h-[680px] w-[680px] rounded-full opacity-[0.26] transition-[background] duration-700 ease-out"
        style={{
          background: `radial-gradient(circle, ${theme.orbPrimary} 0%, transparent 68%)`,
        }}
      />

      {/* Secondary warm highlight top-right orb */}
      <div
        className="absolute top-16 -right-36 h-[620px] w-[620px] rounded-full opacity-[0.18] transition-[background] duration-700 ease-out"
        style={{
          background: `radial-gradient(circle, ${theme.orbSecondary} 0%, transparent 68%)`,
        }}
      />

      {/* Deep anchor bottom-center orb */}
      <div
        className="absolute -bottom-56 left-1/2 -translate-x-1/2 h-[560px] w-[920px] rounded-full opacity-[0.30] transition-[background] duration-700 ease-out"
        style={{
          background: `radial-gradient(ellipse, ${theme.orbTertiary} 0%, transparent 70%)`,
        }}
      />

      {/* Subtle layered dark shadow overlay & peripheral vignette for Neo-Glass depth */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,transparent_20%,rgba(5,7,12,0.55)_74%,rgba(4,6,10,0.85)_100%)]" />
      <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#05070c]/80 via-[#05070c]/25 to-transparent" />
    </div>
  );
}
