"use client";

import React, { useRef } from "react";

interface TiltSpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  accentColor?: string;
  maxTilt?: number;
  disableTilt?: boolean;
}

/**
 * Interactive 3D micro-tilt + pointer-tracking chromatic spotlight glow card.
 * Updates CSS custom properties & GPU `transform` directly via ref (zero React
 * re-renders on pointer move), automatically skipping touch pointers and honoring
 * `prefers-reduced-motion: reduce`.
 */
export function TiltSpotlightCard({
  children,
  className = "",
  accentColor = "rgba(245, 190, 66, 0.24)",
  maxTilt = 4.5,
  disableTilt = false,
}: TiltSpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const el = cardRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const clientX = event.clientX;
    const clientY = event.clientY;

    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;

      el.style.setProperty("--spot-x", `${(relX * 100).toFixed(1)}%`);
      el.style.setProperty("--spot-y", `${(relY * 100).toFixed(1)}%`);
      el.style.setProperty("--spot-opacity", "1");

      if (!disableTilt) {
        const rotateY = (relX - 0.5) * 2 * maxTilt;
        const rotateX = (0.5 - relY) * 2 * maxTilt;
        el.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(0)`;
      }
    });
  }

  function handlePointerLeave() {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty("--spot-opacity", "0");
    if (!disableTilt) {
      el.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0)";
    }
  }

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ "--spot-color": accentColor } as React.CSSProperties}
      className={`tilt-spotlight-card relative will-change-transform ${className}`}
    >
      <div aria-hidden="true" className="tilt-spotlight-glow pointer-events-none absolute inset-0 rounded-[inherit]" />
      {children}
    </div>
  );
}
