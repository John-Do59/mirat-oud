"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  GitCompareArrows,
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
  DupeItem,
  NoteCatalogItem,
  OlfactoryFamily,
  PerformancePredictResponse,
  PerfumeSummary,
} from "@/lib/types";
import {
  CONCENTRATION_FILTER_OPTIONS,
  CONCENTRATION_LABELS,
  OLFACTORY_FAMILY_LIST,
  OLFACTORY_THEMES,
  getAccordColor,
  getOlfactoryTheme,
} from "@/lib/olfactory";
import {
  getNotesCatalog,
  getOrientalDupes,
  getPerfumeDetail,
  predictCustomFormula,
  predictPerfumePerformance,
  searchPerfumes,
} from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";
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
  const router = useRouter();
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
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function persistPredictionToWardrobe(params: {
    label: string;
    olfactoryFamily: OlfactoryFamily;
    concentrationType: ConcentrationType;
    targetGender: "male" | "female" | "unisex";
    top: string[];
    middle: string[];
    base: string[];
    accordMap: Record<string, number>;
    result: PerformancePredictResponse;
  }) {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const sortedKeys = Object.keys(params.accordMap).sort();
      const canonicalPayload = JSON.stringify({
        l: params.label.toLowerCase(),
        f: params.olfactoryFamily,
        c: params.concentrationType,
        g: params.targetGender,
        t: [...params.top].map((n) => n.toLowerCase()).sort(),
        m: [...params.middle].map((n) => n.toLowerCase()).sort(),
        b: [...params.base].map((n) => n.toLowerCase()).sort(),
        a: sortedKeys.map((k) => [k, params.accordMap[k]]),
      });

      // Deterministic lightweight hash (FNV-1a 64-bit hex) for DB-level deduplication
      let h1 = 0x811c9dc5;
      let h2 = 0x9e3779b9;
      for (let i = 0; i < canonicalPayload.length; i += 1) {
        const ch = canonicalPayload.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 0x01000193);
        h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
      }
      const formulaHash =
        (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");

      const { error: saveErr } = await supabase.from("saved_predictions").upsert(
        {
          user_id: user.id,
          formula_hash: formulaHash,
          formula_label: params.label.slice(0, 120),
          olfactory_family: params.olfactoryFamily,
          concentration_type: params.concentrationType,
          gender: params.targetGender,
          top_notes: params.top.slice(0, 10),
          middle_notes: params.middle.slice(0, 10),
          base_notes: params.base.slice(0, 10),
          accords: params.accordMap,
          longevity_score: Number(params.result.longevity.score.toFixed(2)),
          longevity_label: params.result.longevity.label,
          sillage_score: Number(params.result.sillage.score.toFixed(2)),
          sillage_label: params.result.sillage.label,
          dominant_season: params.result.seasonality.dominant_season,
          dominant_daypart: params.result.seasonality.dominant_daypart,
          created_at: new Date().toISOString(),
        },
        { onConflict: "user_id,formula_hash" }
      );
      if (!saveErr) {
        setSavedNotice("Prédiction enregistrée dans votre Garde-Robe.");
      }
    } catch {
      // Non-blocking persistence: never break the prediction display
    }
  }

  // Reference Perfume Autocomplete -> Auto-load formula + live Oriental Dupes!
  const [refQuery, setRefQuery] = useState("");
  const [refSuggestions, setRefSuggestions] = useState<PerfumeSummary[]>([]);
  const [refSearching, setRefSearching] = useState(false);
  const [refOpen, setRefOpen] = useState(false);
  const [refActiveIdx, setRefActiveIdx] = useState(-1);
  const [selectedRef, setSelectedRef] = useState<PerfumeSummary | null>(null);
  const [refDupes, setRefDupes] = useState<DupeItem[]>([]);
  const [loadingRef, setLoadingRef] = useState(false);

  const theme = getOlfactoryTheme(family);

  useEffect(() => {
    const trimmed = refQuery.trim();
    if (trimmed.length < 2 || selectedRef) {
      setRefSuggestions([]);
      setRefActiveIdx(-1);
      return;
    }
    const timer = setTimeout(async () => {
      setRefSearching(true);
      try {
        const res = await searchPerfumes({ q: trimmed, limit: 6 });
        setRefSuggestions(res.items);
        setRefActiveIdx(res.items.length > 0 ? 0 : -1);
      } catch {
        setRefSuggestions([]);
      } finally {
        setRefSearching(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [refQuery, selectedRef]);

  async function handleSelectReference(item: PerfumeSummary) {
    setSelectedRef(item);
    setRefQuery(`${item.name} — ${item.brand}`);
    setRefSuggestions([]);
    setRefOpen(false);
    setLoadingRef(true);
    setError(null);
    try {
      const [detail, dupesRes, predRes] = await Promise.all([
        getPerfumeDetail(item.perfume_id),
        getOrientalDupes(item.perfume_id, { limit: 4 }).catch(() => null),
        predictPerfumePerformance(item.perfume_id, 8).catch(() => null),
      ]);
      let loadedFamily: OlfactoryFamily = item.olfactory_family;
      let loadedConc: ConcentrationType =
        item.concentration_type === "unknown" ? "edp" : item.concentration_type;
      let loadedGender: "male" | "female" | "unisex" = "unisex";
      let loadedAccords: Record<string, number> = { ...accords };
      let loadedTop: string[] = [];
      let loadedMid: string[] = [];
      let loadedBase: string[] = [];

      if (detail) {
        loadedFamily = detail.olfactory_family;
        loadedConc =
          detail.concentration_type === "unknown" ? "edp" : detail.concentration_type;
        if (detail.gender === "male" || detail.gender === "female" || detail.gender === "unisex") {
          loadedGender = detail.gender;
        }
        setFamily(loadedFamily);
        setConcentration(loadedConc);
        setGender(loadedGender);
        setIsOriental(detail.is_oriental_house);
        setBrand(detail.brand);
        if (detail.year) setYear(String(detail.year));
        const nextAccords: Record<string, number> = {};
        for (const a of detail.accords.slice(0, 8)) {
          nextAccords[a.name.toLowerCase()] = Math.round(a.strength);
        }
        if (Object.keys(nextAccords).length > 0) {
          loadedAccords = nextAccords;
          setAccords(nextAccords);
        }
        loadedTop = detail.pyramid.top.slice(0, 6).map((n) => n.name);
        loadedMid = detail.pyramid.middle.slice(0, 6).map((n) => n.name);
        loadedBase = (detail.pyramid.base.length > 0 ? detail.pyramid.base : detail.pyramid.flat)
          .slice(0, 6)
          .map((n) => n.name);
        setTopNotes(loadedTop);
        setMiddleNotes(loadedMid);
        setBaseNotes(loadedBase);
      }
      setRefDupes(dupesRes?.dupes ?? []);
      if (predRes) {
        setPrediction(predRes);
        void persistPredictionToWardrobe({
          label: `${item.name} — ${item.brand}`,
          olfactoryFamily: loadedFamily,
          concentrationType: loadedConc,
          targetGender: loadedGender,
          top: loadedTop,
          middle: loadedMid,
          base: loadedBase,
          accordMap: loadedAccords,
          result: predRes,
        });
      }
    } finally {
      setLoadingRef(false);
    }
  }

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
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.push("/connexion?next=/predicteur");
        return;
      }

      const res = await predictCustomFormula(
        {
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
        },
        session.access_token
      );
      setPrediction(res);
      setSavedNotice(null);
      const customLabel = selectedRef?.name
        ? `${selectedRef.name} (${CONCENTRATION_LABELS[concentration].short})`
        : brand.trim()
          ? `${brand.trim()} — ${theme.labelFr}`
          : `Formule ${theme.labelFr} (${CONCENTRATION_LABELS[concentration].short})`;
      void persistPredictionToWardrobe({
        label: customLabel,
        olfactoryFamily: family,
        concentrationType: concentration,
        targetGender: gender,
        top: topNotes,
        middle: middleNotes,
        base: baseNotes,
        accordMap: accords,
        result: res,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("API 401")) {
        router.push("/connexion?next=/predicteur");
        return;
      }
      setError(
        "Impossible de calculer l'estimation pour le moment. Veuillez réessayer dans un instant."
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
        {/* Editorial Hero Card — Oriental Perfumer's Organ */}
        <div className="neo-visual-card group relative min-h-[280px] sm:min-h-[360px] lg:min-h-[440px] px-6 sm:px-9 py-7 sm:py-9 flex flex-col md:flex-row md:items-end justify-between gap-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/boutique-atelier-ia.webp"
            alt="Atelier du parfumeur IA Mir'at Oud — Molécules dorées, pipette et vitrines d'essences"
            className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.03]"
          />
          {/* Balanced bottom-up & left subtle gradient keeping glowing molecules, golden dropper and vitrines fully visible */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#050406]/92 via-[#050406]/55 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050406]/70 via-[#050406]/25 to-transparent"
          />

          <div className="relative z-10 space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-[#07090f]/60 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-200 backdrop-blur-xl">
              <FlaskConical className="h-3.5 w-3.5" />
              Studio Prédictif IA • Laboratoire Olfactif
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-[0.01em] text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
              Simulez une <span className="italic text-gold-gradient">Formule Olfactive</span>
            </h1>
            <p className="text-sm text-slate-200/95">
              Composez votre pyramide, dosez les accords et choisissez la concentration (Extrait, EDP, Cologne…) pour estimer la tenue, le sillage, la saison idéale et le rôle de chaque ingrédient en temps réel.
            </p>
          </div>

          <button
            type="button"
            onClick={resetFormula}
            className="relative z-10 self-start md:self-auto inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#090c14]/70 px-4 py-2 text-xs font-medium text-slate-100 backdrop-blur-xl hover:border-amber-300/45 hover:text-amber-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Réinitialiser
          </button>
        </div>

        {/* Reference Perfume Lookup -> Auto-fill Studio + Instant Oriental Dupes */}
        <GlassCard padding="md" className="relative z-30 space-y-4 overflow-visible">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
                <GitCompareArrows className="h-3.5 w-3.5" />
                Recherche Rapide • Parfum Européen, Niche ou Oriental
              </span>
              <h2 className="font-display text-2xl font-medium text-white">
                Trouver un Dupe Oriental ou charger une référence existante
              </h2>
            </div>
            {selectedRef && (
              <button
                type="button"
                onClick={() => {
                  setSelectedRef(null);
                  setRefQuery("");
                  setRefDupes([]);
                }}
                className="text-xs text-slate-400 hover:text-amber-200 cursor-pointer"
              >
                Effacer la référence
              </button>
            )}
          </div>

          <div className="relative z-30">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-300/80" />
            <input
              type="search"
              role="combobox"
              aria-expanded={refOpen && refQuery.trim().length >= 2}
              aria-autocomplete="list"
              value={refQuery}
              onFocus={() => setRefOpen(true)}
              onBlur={() => setTimeout(() => setRefOpen(false), 200)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setRefOpen(false);
                } else if (e.key === "ArrowDown" && refSuggestions.length > 0) {
                  e.preventDefault();
                  setRefActiveIdx((prev) => (prev + 1) % refSuggestions.length);
                } else if (e.key === "ArrowUp" && refSuggestions.length > 0) {
                  e.preventDefault();
                  setRefActiveIdx((prev) => (prev <= 0 ? refSuggestions.length - 1 : prev - 1));
                } else if (e.key === "Enter" && refActiveIdx >= 0 && refSuggestions[refActiveIdx]) {
                  e.preventDefault();
                  handleSelectReference(refSuggestions[refActiveIdx]);
                }
              }}
              onChange={(e) => {
                setRefQuery(e.target.value);
                setRefOpen(true);
                if (selectedRef) setSelectedRef(null);
              }}
              placeholder="Tapez un parfum (ex. La Nuit de l'Homme Yves Saint Laurent, Bleu de Chanel, Aventus…)"
              className="glass-input w-full rounded-2xl pl-11 pr-4 py-3 text-sm placeholder:text-slate-400"
            />

            {refOpen && !selectedRef && refQuery.trim().length >= 2 && (
              <div className="glass-dropdown absolute left-0 right-0 top-full z-50 mt-2 max-h-[420px] overflow-y-auto rounded-2xl p-2">
                {refSearching && refSuggestions.length === 0 ? (
                  <p className="flex items-center gap-2 px-4 py-3 text-xs text-slate-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
                    Recherche dans les 140 228 fragrances…
                  </p>
                ) : refSuggestions.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-slate-400">
                    Aucune référence trouvée pour « {refQuery.trim()} ». Essayez un nom ou une maison.
                  </p>
                ) : (
                  <ul className="divide-y divide-white/[0.07]">
                    {refSuggestions.map((item, idx) => {
                      const famTheme = OLFACTORY_THEMES[item.olfactory_family];
                      const isHighlighted = idx === refActiveIdx;
                      return (
                        <li
                          key={item.perfume_id}
                          onMouseEnter={() => setRefActiveIdx(idx)}
                          className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors ${
                            isHighlighted ? "bg-amber-400/15" : "hover:bg-white/[0.08]"
                          }`}
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelectReference(item);
                            }}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <p className="font-display text-lg font-medium text-white truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {item.brand} {item.year ? `• ${item.year}` : ""}
                            </p>
                          </button>
                          <span
                            className="hidden sm:inline-block shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-medium"
                            style={{
                              backgroundColor: famTheme.badgeBg,
                              border: `1px solid ${famTheme.badgeBorder}`,
                              color: famTheme.badgeText,
                            }}
                          >
                            {famTheme.labelFr}
                          </span>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelectReference(item);
                            }}
                            className="shrink-0 rounded-full border border-amber-300/45 bg-amber-400/20 px-3 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-400/30 cursor-pointer"
                          >
                            Charger &amp; Estimer
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {loadingRef && (
            <div className="flex items-center gap-2 text-xs text-amber-200">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Chargement de la pyramide et recherche des dupes orientaux…
            </div>
          )}

          {selectedRef && !loadingRef && (
            <div className="space-y-3 border-t border-white/10 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-300">
                  Pyramide de <strong className="text-white">{selectedRef.name}</strong> ({selectedRef.brand}) chargée dans le Studio — meilleures alternatives orientales :
                </p>
                <Link
                  href={`/parfum/${selectedRef.perfume_id}#dupes-orientaux`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-200 hover:text-amber-100"
                >
                  Voir tous les dupes &amp; filtrer par Extrait/EDP
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {refDupes.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {refDupes.map((d) => (
                    <Link
                      key={d.perfume_id}
                      href={`/parfum/${d.perfume_id}`}
                      className="glass-capsule rounded-2xl p-3 flex items-center justify-between gap-2.5 hover:border-amber-300/45 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-amber-300/85 truncate">
                          {d.brand}
                        </p>
                        <p className="font-display text-lg font-medium text-white truncate">
                          {d.name}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {CONCENTRATION_LABELS[d.concentration_type]?.short || "EDP"}
                        </p>
                      </div>
                      <DupeMatchRing similarityScore={d.similarity_score} size={48} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </GlassCard>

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

              {/* Concentration + Gender + Brand + Year */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <label htmlFor="pred-conc" className="block text-xs font-medium text-slate-200">
                    Concentration (impact majeur sur la tenue &amp; le sillage)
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
      </div>
    </div>
  );
}
