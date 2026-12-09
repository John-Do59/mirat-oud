"use client";

import React from "react";
import { motion } from "framer-motion";
import type { OlfactoryFamily } from "@/lib/types";
import { getOlfactoryTheme } from "@/lib/olfactory";

interface AmbientOrbsProps {
  family?: OlfactoryFamily | null;
}

export function AmbientOrbs({ family = "amber_oriental" }: AmbientOrbsProps) {
  const theme = getOlfactoryTheme(family);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Primary luminous top-left orb */}
      <motion.div
        animate={{
          backgroundColor: theme.orbPrimary,
          scale: [1, 1.07, 1],
          x: [0, 18, 0],
          y: [0, -12, 0],
        }}
        transition={{
          backgroundColor: { duration: 0.9, ease: "easeInOut" },
          scale: { duration: 14, repeat: Infinity, ease: "easeInOut" },
          x: { duration: 18, repeat: Infinity, ease: "easeInOut" },
          y: { duration: 16, repeat: Infinity, ease: "easeInOut" },
        }}
        className="absolute -top-40 -left-24 h-[540px] w-[540px] rounded-full opacity-[0.20] blur-[150px]"
      />

      {/* Secondary warm highlight top-right orb */}
      <motion.div
        animate={{
          backgroundColor: theme.orbSecondary,
          scale: [1, 0.94, 1],
          x: [0, -24, 0],
          y: [0, 20, 0],
        }}
        transition={{
          backgroundColor: { duration: 0.9, ease: "easeInOut" },
          scale: { duration: 17, repeat: Infinity, ease: "easeInOut" },
          x: { duration: 21, repeat: Infinity, ease: "easeInOut" },
          y: { duration: 15, repeat: Infinity, ease: "easeInOut" },
        }}
        className="absolute top-28 -right-28 h-[480px] w-[480px] rounded-full opacity-[0.14] blur-[155px]"
      />

      {/* Deep anchor bottom-center orb */}
      <motion.div
        animate={{
          backgroundColor: theme.orbTertiary,
        }}
        transition={{ duration: 0.9, ease: "easeInOut" }}
        className="absolute -bottom-44 left-1/2 -translate-x-1/2 h-[440px] w-[720px] rounded-full opacity-[0.28] blur-[160px]"
      />

      {/* Subtle layered dark shadow overlay & peripheral vignette for Neo-Glass depth */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,transparent_18%,rgba(5,7,12,0.58)_72%,rgba(4,6,10,0.86)_100%)]" />
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#05070c]/80 via-[#05070c]/30 to-transparent" />
    </div>
  );
}
