"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  duration?: number;
  once?: boolean;
}

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Scroll-triggered entrance reveal animating strictly GPU-composited properties
 * (`opacity` and `transform`). Immediately renders statically when the user enables
 * `prefers-reduced-motion: reduce`.
 */
export function Reveal({
  children,
  className = "",
  delay = 0,
  y = 22,
  duration = 0.62,
  once = true,
}: RevealProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: "some" }}
      transition={{ duration, delay, ease: LUXURY_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
