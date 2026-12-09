import React, { useId } from "react";
import type { OlfactoryFamily } from "@/lib/types";
import { getOlfactoryTheme } from "@/lib/olfactory";

interface BottleSilhouetteProps {
  family?: OlfactoryFamily | null;
  isOriental?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const DIMENSIONS = {
  sm: "h-24 w-20",
  md: "h-36 w-28",
  lg: "h-56 w-44",
};

/**
 * IP-compliant bespoke Liquid Glass perfume flacon silhouette.
 * Zero copyrighted brand photography — dynamically tinted by olfactory family juice tones.
 */
export function BottleSilhouette({
  family = "amber_oriental",
  isOriental = false,
  size = "md",
  className = "",
}: BottleSilhouetteProps) {
  const uid = useId().replace(/:/g, "");
  const theme = getOlfactoryTheme(family);

  return (
    <div
      className={`relative flex items-center justify-center ${DIMENSIONS[size]} ${className}`}
      aria-hidden="true"
    >
      {/* Ambient juice halo behind glass */}
      <div
        className="absolute inset-3 rounded-full opacity-35 blur-2xl"
        style={{
          background: `radial-gradient(circle, ${theme.juiceTop} 0%, transparent 72%)`,
        }}
      />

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

        {/* Ornate domed oriental cap vs minimalist architectural cap */}
        {isOriental ? (
          <g>
            <path
              d="M46 38V24C46 15.5 52.5 9 60 9C67.5 9 74 15.5 74 24V38H46Z"
              fill={`url(#cap-${uid})`}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1"
            />
            <circle cx="60" cy="7.5" r="3" fill="#FDE68A" />
          </g>
        ) : (
          <rect
            x="45"
            y="14"
            width="30"
            height="24"
            rx="5"
            fill={`url(#cap-${uid})`}
            stroke="rgba(255,255,255,0.4)"
            strokeWidth="1"
          />
        )}

        {/* Atomizer collar */}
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

        {/* Outer crystal flacon body */}
        <path
          d={
            isOriental
              ? "M36 48C28 52 22 61 22 72V132C22 141 29 148 38 148H82C91 148 98 141 98 132V72C98 61 92 52 84 48H36Z"
              : "M28 50C25 50 23 53 23 56V136C23 142.6 28.4 148 35 148H85C91.6 148 97 142.6 97 136V56C97 53 95 50 92 50H28Z"
          }
          fill={`url(#glass-${uid})`}
          stroke="rgba(255,255,255,0.32)"
          strokeWidth="1.2"
        />

        {/* Inner tinted fragrance juice */}
        <path
          d={
            isOriental
              ? "M30 68C30 64 33 61 37 61H83C87 61 90 64 90 68V130C90 136 85 140 79 140H41C35 140 30 136 30 130V68Z"
              : "M30 66H90V133C90 137 86.5 140 82.5 140H37.5C33.5 140 30 137 30 133V66Z"
          }
          fill={`url(#juice-${uid})`}
        />

        {/* Dip tube */}
        <line
          x1="60"
          y1="45"
          x2="60"
          y2="138"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.2"
          strokeDasharray="2 1"
        />

        {/* Glass specular highlight streak */}
        <path
          d="M32 62V130"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M39 56H81"
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Minimalist embossed label plate */}
        <rect
          x="40"
          y="86"
          width="40"
          height="26"
          rx="4"
          fill="rgba(10,12,18,0.48)"
          stroke="rgba(251,191,36,0.35)"
          strokeWidth="0.8"
        />
        <line x1="48" y1="96" x2="72" y2="96" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
        <line x1="52" y1="103" x2="68" y2="103" stroke="rgba(255,255,255,0.45)" strokeWidth="1" strokeLinecap="round" />
      </svg>
    </div>
  );
}
