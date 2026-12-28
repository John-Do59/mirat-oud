"use client";

import React, { useMemo } from "react";
import type { AppLocale } from "@/i18n/routing";
import { ChevronDown, FlaskConical } from "lucide-react";
import type { PerfumeDetail } from "@/lib/types";
import { getAccordColor } from "@/lib/olfactory";
import { localizeAccord } from "@/lib/editorial";
import { GlassCard } from "@/components/glass/GlassCard";
import { NoteCapsule } from "@/components/glass/NoteCapsule";

interface PerfumePyramidSectionProps {
  perfume: PerfumeDetail;
  locale: AppLocale;
}

export function PerfumePyramidSection({ perfume, locale }: PerfumePyramidSectionProps) {
  const isEn = locale === "en";

  const maxAccordStrength = useMemo(() => {
    if (!perfume.accords.length) return 100;
    return Math.max(10, ...perfume.accords.map((a) => a.strength));
  }, [perfume.accords]);

  const pyramidStages = useMemo(() => {
    return [
      {
        key: "top" as const,
        title: isEn ? "The Opening — Top Notes" : "L'Envolée — Notes de Tête",
        timing: "0 – 15 min",
        subtitle: isEn
          ? "The first bright spark on spray, immediate and lively."
          : "La première étincelle à la vaporisation, vive et immédiate.",
        accentClass: "text-sky-200 border-sky-400/40 bg-sky-400/15",
        dotColor: "#38BDF8",
        notes: perfume.pyramid.top,
      },
      {
        key: "middle" as const,
        title: isEn ? "The Heart — Middle Notes" : "Le Cœur Battant — Notes de Cœur",
        timing: "15 min – 3h",
        subtitle: isEn
          ? "The central personality unfolding the core character of the scent."
          : "La personnalité centrale qui déploie tout le caractère du parfum.",
        accentClass: "text-fuchsia-200 border-fuchsia-400/40 bg-fuchsia-400/15",
        dotColor: "#E879F9",
        notes: perfume.pyramid.middle,
      },
      {
        key: "base" as const,
        title: isEn ? "The Drydown — Base Notes" : "L'Empreinte — Notes de Fond",
        timing: "3h – 12h+",
        subtitle: isEn
          ? "The deep lasting trail that anchors on skin and leaves the memory."
          : "Le sillage profond qui épouse la peau et laisse le souvenir.",
        accentClass: "text-amber-200 border-amber-400/45 bg-amber-400/15",
        dotColor: "#FBBF24",
        notes: perfume.pyramid.base,
      },
    ].filter((s) => s.notes.length > 0);
  }, [perfume.pyramid, isEn]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <GlassCard padding="lg" className="lg:col-span-4 space-y-5">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
            {isEn ? "Sensory Imprint" : "Empreinte Sensorielle"}
          </span>
          <h2 className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
            {isEn ? "Main Accords" : "Accords Dominants"}
          </h2>
        </div>

        {perfume.accords.length > 0 ? (
          <div className="space-y-3.5 pt-1 tabular-nums">
            {perfume.accords.slice(0, 10).map((accord) => {
              const pct = Math.max(
                16,
                Math.min(100, Math.round((accord.strength / maxAccordStrength) * 100))
              );
              const color = getAccordColor(accord.name);
              return (
                <div key={accord.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium capitalize text-slate-100">
                      {localizeAccord(accord.name, locale)}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {Math.round(accord.strength)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07] p-[1px]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        background: `linear-gradient(90deg, ${color}80 0%, ${color} 100%)`,
                        boxShadow: `0 0 14px ${color}55`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            Aucun accord principal renseigné pour cette fragrance.
          </p>
        )}
      </GlassCard>

      {/* Frise d'Évolution sur Peau (Pyramide Olfactive en Capsules Neo-Glass) */}
      <GlassCard padding="lg" className="lg:col-span-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
              {isEn ? "Architecture & Skin Evolution" : "Architecture & Temps sur Peau"}
            </span>
            <h2 className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
              {isEn ? "Olfactory Pyramid Evolution" : "Évolution de la Pyramide Olfactive"}
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            {perfume.pyramid.has_tiered_notes
              ? isEn
                ? "Sensory timeline • Top → Heart → Base"
                : "Chronologie sensorielle • Tête → Cœur → Fond"
              : isEn
                ? "Linear composition"
                : "Composition linéaire"}
          </span>
        </div>

        {perfume.pyramid.has_tiered_notes && pyramidStages.length > 0 ? (
          <div className="relative pl-6 sm:pl-7 space-y-7">
            {/* Vertical glowing liquid spine */}
            <div
              aria-hidden="true"
              className="absolute left-[7px] top-2 bottom-4 w-px bg-gradient-to-b from-sky-400/60 via-fuchsia-400/50 to-amber-400/70"
            />

            {pyramidStages.map((stage) => (
              <section key={stage.key} aria-label={stage.title} className="relative space-y-3">
                <span
                  aria-hidden="true"
                  className="absolute -left-6 sm:-left-7 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-[#07090f]"
                  style={{
                    backgroundColor: stage.dotColor,
                    boxShadow: `0 0 16px ${stage.dotColor}`,
                  }}
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-medium text-white">{stage.title}</h3>
                    <p className="text-xs text-slate-400">{stage.subtitle}</p>
                  </div>
                  <span
                    className={`rounded-full border px-3 py-0.5 text-[11px] font-medium ${stage.accentClass}`}
                  >
                    {stage.timing}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {stage.notes.map((note) => (
                    <NoteCapsule key={`${stage.key}-${note.slug}`} note={note} tier={stage.key} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : perfume.pyramid.flat.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {perfume.pyramid.flat.map((note) => (
              <NoteCapsule key={`flat-${note.slug}`} note={note} tier="flat" />
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            La pyramide détaillée n&apos;est pas disponible pour ce parfum.
          </p>
        )}

        {perfume.note_molecules && perfume.note_molecules.length > 0 && (
          <details className="group rounded-2xl border border-white/12 bg-white/[0.03] px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center gap-2.5 text-sm font-medium text-slate-100 select-none [&::-webkit-details-marker]:hidden">
              <ChevronDown className="h-4 w-4 shrink-0 text-amber-300 transition-transform duration-200 -rotate-90 group-open:rotate-0" />
              <FlaskConical className="h-4 w-4 shrink-0 text-amber-300" />
              <span>
                {isEn
                  ? `Molecular Signature (PubChem NIH) — ${perfume.note_molecules.length} key molecules`
                  : `Signature Moléculaire (PubChem NIH) — ${perfume.note_molecules.length} molécules clés`}
              </span>
            </summary>
            <div className="mt-4 space-y-3 border-t border-white/10 pt-3">
              <p className="text-xs text-slate-300">
                {isEn
                  ? "Reference physicochemical properties from PubChem (NIH) explaining volatility and skin longevity for this composition."
                  : "Propriétés physico-chimiques de référence issues de PubChem (NIH) expliquant la volatilité et la tenue sur peau de cette composition."}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 tabular-nums">
                {perfume.note_molecules.map((mol) => (
                  <div
                    key={mol.canonical_id}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-3 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-200">
                        {isEn ? mol.canonical_id.replace(/_/g, " ") : mol.label_fr}
                      </span>
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-300">
                        {mol.molecular_formula || "—"}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-white truncate">{mol.molecule_name}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                      {mol.molecular_weight != null && (
                        <span>{mol.molecular_weight.toFixed(1)} g/mol</span>
                      )}
                      {mol.xlogp != null && <span>XLogP {mol.xlogp.toFixed(1)}</span>}
                      <span>
                        {isEn ? "Volatility" : "Volatilité"}{" "}
                        {Math.round(mol.volatility_score * 100)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </details>
        )}
      </GlassCard>
    </div>
  );
}
