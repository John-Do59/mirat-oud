import React from "react";

interface DupeMatchRingProps {
  similarityScore: number; // 0..1
  size?: number;
}

export function DupeMatchRing({ similarityScore, size = 58 }: DupeMatchRingProps) {
  const pct = Math.round(Math.max(0, Math.min(1, similarityScore)) * 100);
  const strokeWidth = 4.2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);

  const ringColor =
    pct >= 88 ? "#34D399" : pct >= 75 ? "#FBBF24" : "#38BDF8";

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={`Similarité olfactive ${pct}%`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-xs font-bold text-white">{pct}%</span>
        <span className="text-[9px] uppercase tracking-wider text-slate-400">match</span>
      </div>
    </div>
  );
}
