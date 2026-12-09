import React from "react";

interface BrandTitleProps {
  size?: "nav" | "hero";
  showSubtitle?: boolean;
}

export function BrandTitle({ size = "nav", showSubtitle = false }: BrandTitleProps) {
  if (size === "hero") {
    return (
      <div className="flex flex-col items-center text-center">
        <span
          lang="ar"
          dir="rtl"
          className="font-arabic text-arabic-gold text-4xl sm:text-5xl md:text-[58px] leading-tight tracking-normal"
        >
          مِرْآة العُود
        </span>
        <h1 className="font-display mt-1 text-5xl sm:text-6xl md:text-7xl font-normal tracking-[0.02em] text-white">
          Mir&apos;at <span className="italic font-medium text-amber-200/95">Oud</span>
        </h1>
        {showSubtitle && (
          <p className="mt-3 text-[11px] sm:text-xs uppercase tracking-[0.32em] text-slate-300/80">
            Haute Parfumerie &amp; Oriental Dupe Intelligence —{" "}
            <span className="text-amber-300/95">Mory AI Labs</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 group">
      {/* Minimalist glowing mirror-drop emblem */}
      <span
        aria-hidden="true"
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/30 bg-gradient-to-br from-amber-400/20 via-amber-600/10 to-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_0_22px_-4px_rgba(251,191,36,0.45)]"
      >
        <svg viewBox="0 0 28 28" className="h-5 w-5" fill="none">
          <path
            d="M14 3.2C14 3.2 7.5 11.4 7.5 16.7C7.5 20.5 10.4 23.6 14 23.6C17.6 23.6 20.5 20.5 20.5 16.7C20.5 11.4 14 3.2 14 3.2Z"
            stroke="url(#miratGold)"
            strokeWidth="1.5"
          />
          <path
            d="M11.6 16.5C11.6 14.3 13 11.9 14 10.4"
            stroke="#FDE68A"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.85"
          />
          <defs>
            <linearGradient id="miratGold" x1="8" y1="4" x2="20" y2="23" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FEF3C7" />
              <stop offset="0.5" stopColor="#FBBF24" />
              <stop offset="1" stopColor="#D97706" />
            </linearGradient>
          </defs>
        </svg>
      </span>
      <div className="flex flex-col leading-none">
        <div className="flex items-baseline gap-2.5">
          <span className="font-display text-[20px] font-medium tracking-[0.02em] text-white group-hover:text-amber-100 transition-colors">
            Mir&apos;at <span className="italic text-amber-200/95">Oud</span>
          </span>
          <span
            lang="ar"
            dir="rtl"
            className="font-arabic text-arabic-gold text-[17px]"
          >
            مِرْآة العُود
          </span>
        </div>
        <span className="mt-0.5 text-[9px] uppercase tracking-[0.26em] text-slate-400">
          Mory AI Labs
        </span>
      </div>
    </div>
  );
}
