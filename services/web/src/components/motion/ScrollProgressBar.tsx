"use client";

import React, { useEffect, useRef } from "react";

/**
 * Ultra-thin golden reading-progress hairline anchored to the sticky navbar.
 * Uses native CSS Scroll-Driven Animations (`animation-timeline: scroll(block root)`)
 * on supporting browsers (zero JS overhead on scroll), with a passive RAF fallback
 * updating `transform: scaleX(...)` directly via ref for older browsers.
 */
export function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      el.style.transform = "scaleX(0)";
      return;
    }

    // Native CSS Scroll-Driven Animation handles everything on the GPU compositor thread
    if (typeof CSS !== "undefined" && CSS.supports("animation-timeline", "scroll()")) {
      return;
    }

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const pct = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      el.style.transform = `scaleX(${pct.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden"
    >
      <div ref={barRef} className="scroll-progress-bar h-full w-full origin-left" />
    </div>
  );
}
