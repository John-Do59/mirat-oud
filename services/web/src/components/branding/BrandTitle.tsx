import React from "react";

interface BrandTitleProps {
  size?: "nav" | "hero";
  showSubtitle?: boolean;
}

export function BrandTitle({ size = "nav", showSubtitle = false }: BrandTitleProps) {
  if (size === "hero") {
    return (
      <div className="flex flex-col items-center text-center">
        <div className="relative mb-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-full bg-amber-400/20 blur-2xl"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/mirat-oud-medallion.webp?v=2"
            alt="Médaillon officiel Mir'at Oud — مِرْآة العُود"
            width={136}
            height={136}
            className="relative z-10 h-28 w-28 sm:h-36 sm:w-36 rounded-full object-contain drop-shadow-[0_18px_38px_rgba(0,0,0,0.85)]"
          />
        </div>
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
            Haute Parfumerie &amp; Intelligence Olfactive Orientale —{" "}
            <span className="text-amber-300/95">Mory AI Labs</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 group">
      {/* Official circular gold crescent, oud & Arabic calligraphy medallion */}
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full bg-amber-400/20 blur-md opacity-70 transition-opacity duration-300 group-hover:opacity-100"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/mirat-oud-medallion-256.webp?v=2"
          alt="Emblème Mir'at Oud"
          width={44}
          height={44}
          className="relative z-10 h-11 w-11 rounded-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover:scale-105"
        />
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
        <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.22em] text-slate-300">
          Mory AI Labs
        </span>
      </div>
    </div>
  );
}
