import React from "react";

interface DupeMatchRingProps {
  similarityScore: number; // 0..1
  size?: number;
}

export function DupeMatchRing({ similarityScore, size = 64 }: DupeMatchRingProps) {
  const pct = Math.round(Math.max(0, Math.min(1, similarityScore)) * 100);
  const strokeWidth = Math.max(3.5, Math.min(5, size * 0.068));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);

  const ringColor =
    pct >= 88 ? "#10B981" : pct >= 75 ? "#D4A02C" : "#0EA5E9";

  // Keep inner typography strictly proportional to circle diameter so text never touches or crosses the ring stroke
  const showLabel = size >= 60;
  const pctFontSize = Math.round(size * (showLabel ? 0.22 : 0.27));
  const labelFontSize = Math.max(8, Math.round(size * 0.125));

  return (
    <div
      className="relative flex items-center justify-center shrink-0 tabular-nums"
      style={{ width: size, height: size }}
      aria-label={`Similarité olfactive ${pct}%`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--ring-track)"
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
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none select-none">
        <span
          className="font-bold text-white"
          style={{ fontSize: `${pctFontSize}px`, lineHeight: 1 }}
        >
          {pct}%
        </span>
        {showLabel && (
          <span
            className="font-semibold uppercase tracking-[0.08em] text-slate-300"
            style={{ fontSize: `${labelFontSize}px`, lineHeight: 1, marginTop: "2px" }}
          >
            match
          </span>
        )}
      </div>
    </div>
  );
}
