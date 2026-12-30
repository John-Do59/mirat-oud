"use client";

import React, { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { CheckCircle2, Loader2, Plus, Search, Sparkles, X } from "lucide-react";
import type {
  ConcentrationType,
  NoteCatalogItem,
  OlfactoryFamily,
  PerformancePredictResponse,
} from "@/lib/types";
import {
  CONCENTRATION_FILTER_OPTIONS,
  CONCENTRATION_LABELS,
  OLFACTORY_FAMILY_LIST,
  getAccordColor,
  getOlfactoryTheme,
} from "@/lib/olfactory";
import { getNotesCatalog } from "@/lib/api";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { ShapExplainabilityPanel } from "@/components/glass/ShapExplainabilityPanel";
import { CORE_ACCORDS, QUICK_NOTES_BY_TIER } from "@/components/predictor/formulaPresets";

interface FormulaBuilderFormProps {
  family: OlfactoryFamily;
  concentration: ConcentrationType;
  gender: "male" | "female" | "unisex";
  isOriental: boolean;
  brand: string;
  year: string;
  accords: Record<string, number>;
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  loading: boolean;
  error: string | null;
  savedNotice: string | null;
  prediction: PerformancePredictResponse | null;
  onFamilyChange: (f: OlfactoryFamily) => void;
  onConcentrationChange: (c: ConcentrationType) => void;
  onGenderChange: (g: "male" | "female" | "unisex") => void;
  onIsOrientalChange: (val: boolean) => void;
  onBrandChange: (val: string) => void;
  onYearChange: (val: string) => void;
  onAccordStrengthChange: (name: string, val: number) => void;
  onToggleNote: (tier: "top" | "middle" | "base", noteName: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function FormulaBuilderForm({
  family,
  concentration,
  gender,
  isOriental,
  brand,
  year,
  accords,
  topNotes,
  middleNotes,
  baseNotes,
  loading,
  error,
  savedNotice,
  prediction,
  onFamilyChange,
  onConcentrationChange,
  onGenderChange,
  onIsOrientalChange,
  onBrandChange,
  onYearChange,
  onAccordStrengthChange,
  onToggleNote,
  onSubmit,
}: FormulaBuilderFormProps) {
  const theme = getOlfactoryTheme(family);
  const [activeTier, setActiveTier] = useState<"top" | "middle" | "base">("base");
  const [noteQuery, setNoteQuery] = useState("");
  const [noteSuggestions, setNoteSuggestions] = useState<NoteCatalogItem[]>([]);

  useEffect(() => {
    const trimmed = noteQuery.trim();
    if (trimmed.length < 2) {
      setNoteSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await getNotesCatalog({ q: trimmed, limit: 12 });
        setNoteSuggestions(res);
      } catch {
        setNoteSuggestions([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [noteQuery]);

  const currentTierNotes =
    activeTier === "top" ? topNotes : activeTier === "middle" ? middleNotes : baseNotes;

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT: Formula Parameters */}
      <div className="lg:col-span-7 space-y-6">
        {/* Step 1: Identity & Concentration */}
        <GlassCard padding="lg" className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">1. Famille &amp; Concentration</h2>
            <span className="text-base font-arabic text-arabic-gold" lang="ar" dir="rtl">
              {theme.arabicAccent}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {OLFACTORY_FAMILY_LIST.map((f) => {
              const active = family === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onFamilyChange(f.id)}
                  className={`rounded-2xl p-3 text-left transition-all cursor-pointer border ${
                    active
                      ? "bg-white/[0.12] border-amber-300/60 shadow-[0_0_20px_rgba(251,191,36,0.18)]"
                      : "bg-white/[0.03] border-white/10 hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={f.iconAsset}
                      alt={f.heroIngredientLabel}
                      width={32}
                      height={32}
                      loading="lazy"
                      className="h-8 w-8 shrink-0 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{f.labelFr}</p>
                      <p className="text-[10px] text-slate-400 truncate">{f.editorialTag}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <label htmlFor="pred-conc" className="block text-xs font-medium text-slate-200">
                Concentration (impact majeur sur la tenue &amp; le sillage)
              </label>
              <select
                id="pred-conc"
                value={concentration}
                onChange={(e) => onConcentrationChange(e.target.value as ConcentrationType)}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm cursor-pointer"
              >
                {CONCENTRATION_FILTER_OPTIONS.map((c) => (
                  <option key={c} value={c} className="bg-[#0d101b] text-white">
                    {CONCENTRATION_LABELS[c].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pred-gender" className="block text-xs font-medium text-slate-200">
                Public / Genre
              </label>
              <select
                id="pred-gender"
                value={gender}
                onChange={(e) => onGenderChange(e.target.value as "male" | "female" | "unisex")}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm cursor-pointer"
              >
                <option value="unisex" className="bg-[#0d101b] text-white">
                  Mixte / Unisexe
                </option>
                <option value="male" className="bg-[#0d101b] text-white">
                  Masculin
                </option>
                <option value="female" className="bg-[#0d101b] text-white">
                  Féminin
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pred-brand" className="block text-xs font-medium text-slate-200">
                Maison / Marque (optionnel)
              </label>
              <input
                id="pred-brand"
                type="text"
                value={brand}
                onChange={(e) => onBrandChange(e.target.value)}
                placeholder="Ex. Lattafa Perfumes, Amouage, Xerjoff…"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pred-year" className="block text-xs font-medium text-slate-200">
                Année de création
              </label>
              <input
                id="pred-year"
                type="number"
                min={1900}
                max={2030}
                value={year}
                onChange={(e) => onYearChange(e.target.value)}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={isOriental}
              onChange={(e) => onIsOrientalChange(e.target.checked)}
              className="h-4 w-4 rounded border-white/25 bg-white/10 accent-amber-400"
            />
            Formule issue d&apos;une maison orientale / moyen-orientale (Oud, Attar, Golfe)
          </label>
        </GlassCard>

        {/* Step 2: Accords Sliders */}
        <GlassCard padding="lg" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">2. Dosage des Accords Dominants</h2>
            <span className="text-xs text-slate-400">
              {Object.keys(accords).length} actif(s)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
            {CORE_ACCORDS.map((accordName) => {
              const value = accords[accordName] ?? 0;
              const color = getAccordColor(accordName);
              return (
                <div key={accordName} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor={`acc-${accordName}`} className="capitalize text-slate-200">
                      {accordName}
                    </label>
                    <span
                      className="font-mono text-[11px]"
                      style={{ color: value > 0 ? color : "#64748b" }}
                    >
                      {value}%
                    </span>
                  </div>
                  <input
                    id={`acc-${accordName}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={value}
                    onChange={(e) => onAccordStrengthChange(accordName, Number(e.target.value))}
                    className="w-full h-1.5 rounded-full bg-white/15 cursor-pointer"
                  />
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* Step 3: Pyramid Notes */}
        <GlassCard padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-white">3. Pyramide des Notes</h2>
            <div className="inline-flex rounded-full border border-white/12 bg-white/[0.04] p-1">
              {(
                [
                  { id: "top", label: `Tête (${topNotes.length})` },
                  { id: "middle", label: `Cœur (${middleNotes.length})` },
                  { id: "base", label: `Fond (${baseNotes.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTier(t.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    activeTier === t.id
                      ? "bg-amber-400/25 text-amber-100 border border-amber-300/35"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={noteQuery}
              onChange={(e) => setNoteQuery(e.target.value)}
              placeholder="Rechercher parmi 2 584 notes (ex. Ambergris, Rose, Cardamom)…"
              className="glass-input w-full rounded-xl pl-10 pr-4 py-2.5 text-sm placeholder:text-slate-500"
            />
          </div>

          {noteSuggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              {noteSuggestions.map((n) => {
                const selected = currentTierNotes.includes(n.note_name);
                return (
                  <button
                    key={n.note_slug}
                    type="button"
                    onClick={() => onToggleNote(activeTier, n.note_name)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                      selected
                        ? "border border-amber-300/50 bg-amber-400/20 text-amber-100"
                        : "border border-white/12 bg-white/[0.05] text-slate-200 hover:border-white/30"
                    }`}
                  >
                    <Plus className="h-3 w-3" />
                    {n.note_name}
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              Suggestions rapides (
              {activeTier === "top" ? "Tête" : activeTier === "middle" ? "Cœur" : "Fond"})
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_NOTES_BY_TIER[activeTier].map((noteName) => {
                const active = currentTierNotes.includes(noteName);
                return (
                  <button
                    key={noteName}
                    type="button"
                    onClick={() => onToggleNote(activeTier, noteName)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? "border border-amber-300/55 bg-amber-400/25 text-amber-100"
                        : "border border-white/12 bg-white/[0.04] text-slate-300 hover:border-white/30 hover:text-white"
                    }`}
                  >
                    {active ? "✓ " : "+ "}
                    {noteName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-white/10 pt-4">
            {(
              [
                { key: "top", title: "Tête", items: topNotes },
                { key: "middle", title: "Cœur", items: middleNotes },
                { key: "base", title: "Fond", items: baseNotes },
              ] as const
            ).map((group) => (
              <div key={group.key} className="glass-capsule rounded-2xl p-3 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                  {group.title}
                </p>
                {group.items.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map((n) => (
                      <span
                        key={n}
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.07] px-2 py-0.5 text-[11px] text-slate-100"
                      >
                        {n}
                        <button
                          type="button"
                          aria-label={`Retirer ${n}`}
                          onClick={() => onToggleNote(group.key, n)}
                          className="text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">Aucune note</p>
                )}
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* RIGHT: Live Flacon Preview + Submit + Output */}
      <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-28">
        <GlassCard padding="lg" className="space-y-5 text-center">
          <div className="flex justify-center">
            <BottleSilhouette family={family} isOriental={isOriental} size="md" />
          </div>

          <div className="space-y-1">
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: theme.badgeBg,
                border: `1px solid ${theme.badgeBorder}`,
                color: theme.badgeText,
              }}
            >
              {theme.labelFr} • {CONCENTRATION_LABELS[concentration].short}
            </span>
            <h3 className="text-lg font-semibold text-white pt-1">
              {brand.trim() || "Formule Sur-Mesure"}
            </h3>
            <p className="text-xs text-slate-400">
              {Object.keys(accords).length} accords •{" "}
              {topNotes.length + middleNotes.length + baseNotes.length} notes sélectionnées
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-[0_0_28px_rgba(245,158,11,0.35)] hover:from-amber-400 hover:to-amber-500 transition-all cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyse de votre formule en cours…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Estimer Tenue, Sillage &amp; Saisons
              </>
            )}
          </button>

          {error && (
            <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3 text-left text-xs text-rose-200">
              {error}
            </div>
          )}

          {savedNotice && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2.5 text-left text-xs text-emerald-200">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {savedNotice}
              </span>
              <Link
                href="/garde-robe?tab=predictions"
                className="shrink-0 font-semibold text-amber-200 hover:underline"
              >
                Voir →
              </Link>
            </div>
          )}
        </GlassCard>

        {prediction && <ShapExplainabilityPanel prediction={prediction} />}
      </div>
    </form>
  );
}
