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
      className="ambient-orbs-layer pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Primary luminous top-left orb */}
      <div
        className="ambient-orb-primary absolute -top-48 -left-32 h-[680px] w-[680px] rounded-full opacity-[0.22] transition-[background,opacity] duration-700 ease-out"
        style={{
          background: `radial-gradient(circle, ${theme.orbPrimary} 0%, transparent 68%)`,
        }}
      />

      {/* Secondary warm highlight top-right orb */}
      <div
        className="ambient-orb-secondary absolute top-16 -right-36 h-[620px] w-[620px] rounded-full opacity-[0.16] transition-[background,opacity] duration-700 ease-out"
        style={{
          background: `radial-gradient(circle, ${theme.orbSecondary} 0%, transparent 68%)`,
        }}
      />

      {/* Deep anchor bottom-center orb */}
      <div
        className="ambient-orb-tertiary absolute -bottom-56 left-1/2 -translate-x-1/2 h-[560px] w-[920px] rounded-full opacity-[0.24] transition-[background,opacity] duration-700 ease-out"
        style={{
          background: `radial-gradient(ellipse, ${theme.orbTertiary} 0%, transparent 70%)`,
        }}
      />

      {/* Theme-aware atmospheric vignette & top depth veil */}
      <div className="ambient-vignette absolute inset-0" />
      <div className="ambient-top-veil absolute inset-x-0 top-0 h-36" />
    </div>
  );
}
