"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";

interface TextRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: "h1" | "h2" | "h3" | "p" | "div";
}

const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Haute-parfumerie editorial masked text reveal: slides typography cleanly out of
 * an `overflow-hidden` clip plane on viewport entry (compositor-only `transform`/`opacity`).
 */
export function TextReveal({
  children,
  className = "",
  delay = 0,
  as = "h2",
}: TextRevealProps) {
  const prefersReducedMotion = useReducedMotion();
  const Tag = as;

  if (prefersReducedMotion) {
    return <Tag className={className}>{children}</Tag>;
  }

  return (
    <Tag className={`overflow-hidden pb-1 ${className}`}>
      <motion.span
        className="block"
        initial={{ y: "105%", opacity: 0 }}
        whileInView={{ y: "0%", opacity: 1 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.72, delay, ease: EDITORIAL_EASE }}
      >
        {children}
      </motion.span>
    </Tag>
  );
}
