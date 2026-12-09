"use client";

import React, { useEffect, useState } from "react";
import {
  FlaskConical,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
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
import { getNotesCatalog, predictCustomFormula } from "@/lib/api";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { ShapExplainabilityPanel } from "@/components/glass/ShapExplainabilityPanel";

interface FormulaPreset {
  id: string;
  label: string;
  subtitle: string;
  olfactory_family: OlfactoryFamily;
  concentration_type: ConcentrationType;
  gender: "male" | "female" | "unisex";
  is_oriental_house: boolean;
  brand: string;
  accords: Record<string, number>;
  top_notes: string[];
  middle_notes: string[];
  base_notes: string[];
}

const FORMULA_PRESETS: FormulaPreset[] = [
  {
    id: "oud_royal",
    label: "Extrait Oud & Safran Royal",
    subtitle: "Extrait de Parfum • Maison Orientale",
    olfactory_family: "amber_oriental",
    concentration_type: "extrait",
    gender: "unisex",
    is_oriental_house: true,
    brand: "Lattafa Perfumes",
    accords: {
      oud: 95,
      amber: 88,
      "warm spicy": 76,
      woody: 72,
      leather: 55,
      rose: 45,
    },
    top_notes: ["Saffron", "Bergamot", "Nutmeg"],
    middle_notes: ["Agarwood (Oud)", "Turkish Rose", "Incense"],
    base_notes: ["Amber", "Sandalwood", "Patchouli", "Benzoin"],
  },
  {
    id: "vanille_orientale",
    label: "Vanille Bourbon & Tonka",
    subtitle: "EDP Intense • Gourmand Ambré",
    olfactory_family: "gourmand",
    concentration_type: "edp_intense",
    gender: "unisex",
    is_oriental_house: true,
    brand: "Maison Alhambra",
    accords: {
      vanilla: 96,
      sweet: 90,
      amber: 78,
      "warm spicy": 64,
      woody: 42,
    },
    top_notes: ["Cinnamon", "Cardamom", "Bergamot"],
    middle_notes: ["Praline", "Dates", "Caramel"],
    base_notes: ["Vanilla", "Tonka Bean", "Benzoin", "Musk"],
  },
  {
    id: "cologne_ete",
    label: "Cologne Agrumes & Néroli",
    subtitle: "Eau de Cologne • Frais Hespéridé",
    olfactory_family: "fresh_citrus",
    concentration_type: "edc",
    gender: "unisex",
    is_oriental_house: false,
    brand: "",
    accords: {
      citrus: 95,
      "fresh spicy": 65,
      aromatic: 70,
      woody: 30,
      musky: 25,
    },
    top_notes: ["Bergamot", "Lemon", "Grapefruit"],
    middle_notes: ["Neroli", "Lavender", "Petitgrain"],
    base_notes: ["Vetiver", "White Musk", "Cedar"],
  },
];

const CORE_ACCORDS = [
  "oud",
  "amber",
  "woody",
  "warm spicy",
  "vanilla",
  "sweet",
  "rose",
  "citrus",
  "fresh spicy",
  "leather",
  "powdery",
  "aromatic",
  "musky",
];

const QUICK_NOTES_BY_TIER: Record<"top" | "middle" | "base", string[]> = {
  top: ["Bergamot", "Saffron", "Cardamom", "Pink Pepper", "Lemon", "Cinnamon", "Lavender", "Apple"],
  middle: ["Agarwood (Oud)", "Turkish Rose", "Jasmine", "Incense", "Iris", "Praline", "Patchouli", "Neroli"],
  base: ["Amber", "Vanilla", "Sandalwood", "Tonka Bean", "Musk", "Cedar", "Benzoin", "Leather", "Vetiver"],
};

export function PredictorClient() {
  const [family, setFamily] = useState<OlfactoryFamily>("amber_oriental");
  const [concentration, setConcentration] = useState<ConcentrationType>("extrait");
  const [gender, setGender] = useState<"male" | "female" | "unisex">("unisex");
  const [isOriental, setIsOriental] = useState<boolean>(true);
  const [brand, setBrand] = useState<string>("Lattafa Perfumes");
  const [year, setYear] = useState<string>("2025");

  const [accords, setAccords] = useState<Record<string, number>>(FORMULA_PRESETS[0].accords);
  const [topNotes, setTopNotes] = useState<string[]>(FORMULA_PRESETS[0].top_notes);
  const [middleNotes, setMiddleNotes] = useState<string[]>(FORMULA_PRESETS[0].middle_notes);
  const [baseNotes, setBaseNotes] = useState<string[]>(FORMULA_PRESETS[0].base_notes);

  const [activeTier, setActiveTier] = useState<"top" | "middle" | "base">("base");
  const [noteQuery, setNoteQuery] = useState("");
  const [noteSuggestions, setNoteSuggestions] = useState<NoteCatalogItem[]>([]);

  const [prediction, setPrediction] = useState<PerformancePredictResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const theme = getOlfactoryTheme(family);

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

  function applyPreset(preset: FormulaPreset) {
    setFamily(preset.olfactory_family);
    setConcentration(preset.concentration_type);
    setGender(preset.gender);
    setIsOriental(preset.is_oriental_house);
    setBrand(preset.brand);
    setAccords({ ...preset.accords });
    setTopNotes([...preset.top_notes]);
    setMiddleNotes([...preset.middle_notes]);
    setBaseNotes([...preset.base_notes]);
    setError(null);
  }

  function resetFormula() {
    setAccords({ amber: 60, woody: 50 });
    setTopNotes([]);
    setMiddleNotes([]);
    setBaseNotes([]);
    setBrand("");
    setPrediction(null);
    setError(null);
  }

  function toggleNote(tier: "top" | "middle" | "base", noteName: string) {
    const setter =
      tier === "top" ? setTopNotes : tier === "middle" ? setMiddleNotes : setBaseNotes;
    setter((prev) =>
      prev.includes(noteName) ? prev.filter((n) => n !== noteName) : [...prev, noteName]
    );
  }

  function setAccordStrength(name: string, val: number) {
    setAccords((prev) => {
      const next = { ...prev };
      if (val <= 0) {
        delete next[name];
      } else {
        next[name] = val;
      }
      return next;
    });
  }

  async function handlePredict(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const parsedYear = year ? Number.parseInt(year, 10) : null;
    const toWeightMap = (arr: string[], weight: number) =>
      Object.fromEntries(arr.map((n) => [n.toLowerCase(), weight]));

    try {
      const res = await predictCustomFormula({
        olfactory_family: family,
        gender,
        concentration_type: concentration,
        brand: brand.trim() || null,
        is_oriental_house: isOriental,
        year: parsedYear && !Number.isNaN(parsedYear) ? parsedYear : null,
        accords,
        top_notes: toWeightMap(topNotes, 60),
        middle_notes: toWeightMap(middleNotes, 75),
        base_notes: toWeightMap(baseNotes, 90),
        top_shap_drivers: 8,
      });
      setPrediction(res);
    } catch {
      setError(
        "Le service ML n'a pas pu calculer cette prédiction. Vérifiez que ml-service est actif sur le port 8002."
      );
    } finally {
      setLoading(false);
    }
  }

  const currentTierNotes =
    activeTier === "top" ? topNotes : activeTier === "middle" ? middleNotes : baseNotes;

  return (
    <div className="relative">
      <AmbientOrbs family={family} />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-20 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-200">
              <FlaskConical className="h-3.5 w-3.5" />
              Studio Prédictif IA • CatBoost v2 + TreeSHAP
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-[0.01em] text-white">
              Simulez une <span className="italic text-gold-gradient">Formule Olfactive</span>
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              Composez votre pyramide, dosez les accords et choisissez la concentration (Extrait, EDP, Cologne…) pour estimer la tenue, le sillage, la saison idéale et les contributions SHAP en temps réel.
            </p>
          </div>

          <button
            type="button"
            onClick={resetFormula}
            className="self-start md:self-auto inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-300 hover:border-white/30 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Réinitialiser
          </button>
        </div>

        {/* 1-Click Presets */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {FORMULA_PRESETS.map((preset) => {
            const pTheme = getOlfactoryTheme(preset.olfactory_family);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="glass-capsule glass-panel-hover rounded-2xl p-4 text-left flex items-center gap-3.5 cursor-pointer"
              >
                <div
                  className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: pTheme.badgeBg,
                    border: `1px solid ${pTheme.badgeBorder}`,
                  }}
                >
                  <Wand2 className="h-4 w-4" style={{ color: pTheme.accentHex }} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{preset.label}</p>
                  <p className="text-[11px] text-slate-400 truncate">{preset.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Main Studio Grid */}
        <form onSubmit={handlePredict} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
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

              {/* 5 Olfactory Families */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {OLFACTORY_FAMILY_LIST.map((f) => {
                  const active = family === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFamily(f.id)}
                      className={`rounded-2xl p-3 text-left transition-all cursor-pointer border ${
                        active
                          ? "bg-white/[0.12] border-amber-300/60 shadow-[0_0_20px_rgba(251,191,36,0.18)]"
                          : "bg-white/[0.03] border-white/10 hover:border-white/25"
                      }`}
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full mb-1.5"
                        style={{ backgroundColor: f.accentHex }}
                      />
                      <p className="text-xs font-semibold text-white">{f.labelFr}</p>
                      <p className="text-[10px] text-slate-400 truncate">{f.editorialTag}</p>
                    </button>
                  );
                })}
              </div>

              {/* Concentration + Gender + Brand + Year */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <label htmlFor="pred-conc" className="block text-xs font-medium text-slate-200">
                    Concentration (impact majeur sur la tenue)
                  </label>
                  <select
                    id="pred-conc"
                    value={concentration}
                    onChange={(e) => setConcentration(e.target.value as ConcentrationType)}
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
                    onChange={(e) => setGender(e.target.value as "male" | "female" | "unisex")}
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm cursor-pointer"
                  >
                    <option value="unisex" className="bg-[#0d101b] text-white">Mixte / Unisexe</option>
                    <option value="male" className="bg-[#0d101b] text-white">Masculin</option>
                    <option value="female" className="bg-[#0d101b] text-white">Féminin</option>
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
                    onChange={(e) => setBrand(e.target.value)}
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
                    onChange={(e) => setYear(e.target.value)}
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={isOriental}
                  onChange={(e) => setIsOriental(e.target.checked)}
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
                        onChange={(e) => setAccordStrength(accordName, Number(e.target.value))}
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

              {/* Search notes from DuckDB catalog */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={noteQuery}
                  onChange={(e) => setNoteQuery(e.target.value)}
                  placeholder="Rechercher parmi 2 582 notes (ex. Ambergris, Rose, Cardamom)…"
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
                        onClick={() => toggleNote(activeTier, n.note_name)}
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

              {/* Quick picks for current tier */}
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Suggestions rapides ({activeTier === "top" ? "Tête" : activeTier === "middle" ? "Cœur" : "Fond"})
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_NOTES_BY_TIER[activeTier].map((noteName) => {
                    const active = currentTierNotes.includes(noteName);
                    return (
                      <button
                        key={noteName}
                        type="button"
                        onClick={() => toggleNote(activeTier, noteName)}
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

              {/* Selected notes recap across all 3 tiers */}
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
                              onClick={() => toggleNote(group.key, n)}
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
                    Inférence CatBoost v2 &amp; TreeSHAP…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Prédire Tenue, Sillage &amp; SHAP
                  </>
                )}
              </button>

              {error && (
                <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3 text-left text-xs text-rose-200">
                  {error}
                </div>
              )}
            </GlassCard>

            {prediction && <ShapExplainabilityPanel prediction={prediction} />}
          </div>
        </form>
      </div>
    </div>
  );
}
