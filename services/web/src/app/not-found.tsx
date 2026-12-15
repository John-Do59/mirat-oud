import React from "react";
import Link from "next/link";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";

export default function NotFound() {
  return (
    <div className="relative">
      <AmbientOrbs family="amber_oriental" />
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <GlassCard padding="lg" className="space-y-5 flex flex-col items-center">
          <BottleSilhouette family="amber_oriental" isOriental={true} size="md" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">
            404 • Fragrance introuvable
          </p>
          <h1 className="text-2xl font-bold text-white">
            Ce flacon s&apos;est évaporé…
          </h1>
          <p className="text-sm text-slate-300">
            La page ou la référence demandée n&apos;existe pas dans le catalogue Mir&apos;at Oud.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/"
              className="rounded-full border border-amber-300/45 bg-amber-400/20 px-5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 transition-colors"
            >
              Retour à l&apos;accueil
            </Link>
            <Link
              href="/explorer"
              className="rounded-full border border-white/15 bg-white/[0.05] px-5 py-2 text-xs font-medium text-slate-200 hover:border-white/30 hover:text-white transition-colors"
            >
              Explorer le catalogue
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
