"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowUp } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

const CIRCLE_RADIUS = 19;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

/**
 * Floating frosted-glass Back-to-Top button with a live golden circular scroll-progress
 * ring. Appears smoothly after scrolling 380px down and updates the SVG ring via ref
 * for zero React re-renders during scroll.
 */
export function BackToTopButton() {
  const t = useTranslations("common");
  const prefersReducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const progressCircleRef = useRef<SVGCircleElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      setVisible((prev) => {
        const next = scrollY > 380;
        return prev === next ? prev : next;
      });
      const circle = progressCircleRef.current;
      if (circle) {
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        const pct = scrollable > 0 ? Math.min(1, Math.max(0, scrollY / scrollable)) : 0;
        circle.style.strokeDashoffset = String(CIRCLE_CIRCUMFERENCE * (1 - pct));
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(sync);
      }
    };

    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          onClick={scrollToTop}
          aria-label={t("backToTop")}
          title={t("backToTop")}
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.9 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="back-to-top-btn fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-40 flex h-12 w-12 items-center justify-center rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80 active:scale-95"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 44 44"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
          >
            <circle
              cx="22"
              cy="22"
              r={CIRCLE_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="opacity-20"
            />
            <circle
              ref={progressCircleRef}
              cx="22"
              cy="22"
              r={CIRCLE_RADIUS}
              fill="none"
              stroke="var(--amber-gold)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={CIRCLE_CIRCUMFERENCE}
              strokeDashoffset={CIRCLE_CIRCUMFERENCE}
            />
          </svg>
          <ArrowUp aria-hidden={true} className="relative z-10 h-4 w-4 text-amber-300 transition-transform duration-200 group-hover:-translate-y-0.5" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
