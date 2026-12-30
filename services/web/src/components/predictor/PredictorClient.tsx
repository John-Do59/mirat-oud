"use client";

import React, { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { FlaskConical, Layers, RotateCcw, Wand2 } from "lucide-react";
import type {
  ConcentrationType,
  DupeItem,
  OlfactoryFamily,
  PerformancePredictResponse,
  PerfumeSummary,
} from "@/lib/types";
import { CONCENTRATION_LABELS, getOlfactoryTheme } from "@/lib/olfactory";
import {
  getOrientalDupes,
  getPerfumeDetail,
  predictCustomFormula,
  predictPerfumePerformance,
} from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { LayeringSimulatorPanel } from "@/components/predictor/LayeringSimulatorPanel";
import {
  FORMULA_PRESETS,
  type FormulaPreset,
} from "@/components/predictor/formulaPresets";
import { FormulaReferenceLookup } from "@/components/predictor/FormulaReferenceLookup";
import { FormulaBuilderForm } from "@/components/predictor/FormulaBuilderForm";

interface PredictorClientProps {
  initialTab?: "formula" | "layering";
  initialBaseId?: string | null;
  initialTopId?: string | null;
}

export function PredictorClient({
  initialTab = "formula",
  initialBaseId = null,
  initialTopId = null,
}: PredictorClientProps) {
  const router = useRouter();
  const [studioMode, setStudioMode] = useState<"formula" | "layering">(initialTab);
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

  const [prediction, setPrediction] = useState<PerformancePredictResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [selectedRef, setSelectedRef] = useState<PerfumeSummary | null>(null);
  const [refDupes, setRefDupes] = useState<DupeItem[]>([]);
  const [loadingRef, setLoadingRef] = useState(false);

  const theme = getOlfactoryTheme(family);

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

  async function handleSelectReference(item: PerfumeSummary) {
    setSelectedRef(item);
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
              Composez votre pyramide, dosez les accords et choisissez la concentration (Extrait,
              EDP, Cologne…) pour estimer la tenue, le sillage, la saison idéale et le rôle de
              chaque ingrédient en temps réel.
            </p>
          </div>

          {studioMode === "formula" && (
            <button
              type="button"
              onClick={resetFormula}
              className="relative z-10 self-start md:self-auto inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#090c14]/70 px-4 py-2 text-xs font-medium text-slate-100 backdrop-blur-xl hover:border-amber-300/45 hover:text-amber-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Réinitialiser
            </button>
          )}
        </div>

        {/* Liquid Glass Studio Mode Switcher */}
        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label="Mode du Studio IA"
            className="liquid-tab-rail inline-flex flex-wrap items-center gap-1.5 rounded-full p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === "formula"}
              onClick={() => setStudioMode("formula")}
              className={`relative inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-all cursor-pointer ${
                studioMode === "formula" ? "liquid-tab-pill text-amber-100" : "liquid-tab-item"
              }`}
            >
              <FlaskConical className="h-4 w-4" />
              Formule Sur-Mesure
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === "layering"}
              onClick={() => setStudioMode("layering")}
              className={`relative inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-all cursor-pointer ${
                studioMode === "layering" ? "liquid-tab-pill text-amber-100" : "liquid-tab-item"
              }`}
            >
              <Layers className="h-4 w-4" />
              Simulateur de Layering
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
                Nouveau
              </span>
            </button>
          </div>
        </div>

        {studioMode === "layering" ? (
          <LayeringSimulatorPanel initialBaseId={initialBaseId} initialTopId={initialTopId} />
        ) : (
          <>
            <FormulaReferenceLookup
              selectedRef={selectedRef}
              refDupes={refDupes}
              loadingRef={loadingRef}
              onSelectReference={handleSelectReference}
              onClearReference={() => {
                setSelectedRef(null);
                setRefDupes([]);
              }}
            />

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

            <FormulaBuilderForm
              family={family}
              concentration={concentration}
              gender={gender}
              isOriental={isOriental}
              brand={brand}
              year={year}
              accords={accords}
              topNotes={topNotes}
              middleNotes={middleNotes}
              baseNotes={baseNotes}
              loading={loading}
              error={error}
              savedNotice={savedNotice}
              prediction={prediction}
              onFamilyChange={setFamily}
              onConcentrationChange={setConcentration}
              onGenderChange={setGender}
              onIsOrientalChange={setIsOriental}
              onBrandChange={setBrand}
              onYearChange={setYear}
              onAccordStrengthChange={setAccordStrength}
              onToggleNote={toggleNote}
              onSubmit={handlePredict}
            />
          </>
        )}
      </div>
    </div>
  );
}
