"use client";

import React, { useId, useState } from "react";
import type { OlfactoryFamily } from "@/lib/types";
import { getBottleAssetPath, getOlfactoryTheme } from "@/lib/olfactory";

interface BottleSilhouetteProps {
  family?: OlfactoryFamily | null;
  isOriental?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const DIMENSIONS = {
  sm: "h-24 w-20",
  md: "h-36 w-28",
  lg: "h-60 w-48",
};

const PIXEL_SIZES = {
  sm: { w: 80, h: 104 },
  md: { w: 112, h: 146 },
  lg: { w: 192, h: 250 },
};

/**
 * IP-compliant bespoke Oriental haute parfumerie crystal flacon.
 * Renders our 5 curated transparent-background studio WebP flacons engraved with
 * metallic gold Arabic calligraphy (zero copyrighted brand photography), with SVG fallback.
 */
export function BottleSilhouette({
  family = "amber_oriental",
  isOriental = false,
  size = "md",
  className = "",
}: BottleSilhouetteProps) {
  const uid = useId().replace(/:/g, "");
  const theme = getOlfactoryTheme(family);
  const [imgFailed, setImgFailed] = useState(false);
  const px = PIXEL_SIZES[size];

  return (
    <div
      className={`relative flex items-center justify-center ${DIMENSIONS[size]} ${className}`}
      aria-hidden="true"
    >
      {/* Ambient family juice halo behind the crystal flacon */}
      <div
        className={`absolute inset-2 rounded-full blur-2xl ${
          isOriental ? "opacity-45" : "opacity-30"
        }`}
        style={{
          background: `radial-gradient(circle, ${theme.juiceTop} 0%, transparent 72%)`,
        }}
      />

      {!imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={getBottleAssetPath(theme.id)}
          alt={`Flacon ${theme.labelFr}`}
          width={px.w}
          height={px.h}
          loading={size === "lg" ? "eager" : "lazy"}
          onError={() => setImgFailed(true)}
          className="relative z-10 h-full w-full object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.82)]"
        />
      ) : (
        <svg
          viewBox="0 0 120 160"
          fill="none"
          className="relative z-10 h-full w-full drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)]"
        >
          <defs>
            <linearGradient id={`juice-${uid}`} x1="60" y1="54" x2="60" y2="146" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={theme.juiceTop} stopOpacity="0.72" />
              <stop offset="100%" stopColor={theme.juiceBottom} stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id={`glass-${uid}`} x1="20" y1="45" x2="100" y2="148" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
              <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id={`cap-${uid}`} x1="42" y1="8" x2="78" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.92" />
              <stop offset="50%" stopColor={isOriental ? "#F59E0B" : "#CBD5E1"} stopOpacity="0.85" />
              <stop offset="100%" stopColor={isOriental ? "#78350F" : "#475569"} stopOpacity="0.95" />
            </linearGradient>
          </defs>

          <path
            d="M46 38V24C46 15.5 52.5 9 60 9C67.5 9 74 15.5 74 24V38H46Z"
            fill={`url(#cap-${uid})`}
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1"
          />
          <rect
            x="50"
            y="38"
            width="20"
            height="7"
            rx="2"
            fill="rgba(255,255,255,0.22)"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="0.8"
          />
          <path
            d="M36 48C28 52 22 61 22 72V132C22 141 29 148 38 148H82C91 148 98 141 98 132V72C98 61 92 52 84 48H36Z"
            fill={`url(#glass-${uid})`}
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="1.2"
          />
          <path
            d="M30 68C30 64 33 61 37 61H83C87 61 90 64 90 68V130C90 136 85 140 79 140H41C35 140 30 136 30 130V68Z"
            fill={`url(#juice-${uid})`}
          />
        </svg>
      )}
    </div>
  );
}
