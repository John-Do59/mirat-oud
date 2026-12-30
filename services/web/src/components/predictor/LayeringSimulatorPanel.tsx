"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { ArrowLeftRight, Layers, Loader2, Wand2 } from "lucide-react";
import type {
  FeedbackAggregateCount,
  FeedbackReasonTag,
  LayeringPartnerItem,
  LayeringSimulateResponse,
  PerfumeSummary,
  UserFeedbackVote,
} from "@/lib/types";
import {
  getPerfumeDetail,
  simulateLayering,
  suggestLayeringPartners,
} from "@/lib/api";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  applyOptimisticVoteDelta,
  fetchFeedbackAggregatesForReference,
  fetchUserFeedbackForReference,
  persistRecommendationVote,
} from "@/lib/feedback";
import { GlassCard } from "@/components/glass/GlassCard";
import { PerfumeLayerPicker } from "@/components/predictor/PerfumeLayerPicker";
import { LayeringPartnerSuggestions } from "@/components/predictor/LayeringPartnerSuggestions";
import { LayeringVerdictResults } from "@/components/predictor/LayeringVerdictResults";

interface LayeringSimulatorPanelProps {
  initialBaseId?: string | null;
  initialTopId?: string | null;
}

const QUICK_DUOS = [
  {
    label: "Khamrah × Aventus",
    subtitle: "Gourmand Épicé + Frais Boisé",
    baseId: "75805",
    topId: "9828",
  },
  {
    label: "Althaïr × BR540",
    subtitle: "Vanille Bourbon + Ambre Boisé",
    baseId: "84109",
    topId: "33519",
  },
  {
    label: "Liquid Brun × BR540",
    subtitle: "Praline Vanillée + Safran Ambré",
    baseId: "94713",
    topId: "33519",
  },
];

export function LayeringSimulatorPanel({
  initialBaseId,
  initialTopId,
}: LayeringSimulatorPanelProps) {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const autoSimulatedPairRef = useRef<string | null>(null);
  const [basePerfume, setBasePerfume] = useState<PerfumeSummary | null>(null);
  const [topPerfume, setTopPerfume] = useState<PerfumeSummary | null>(null);
  const [baseRatio, setBaseRatio] = useState<number>(60); // 60% Base / 40% Top
  const [preferAttar, setPreferAttar] = useState<boolean>(true);

  const [partners, setPartners] = useState<LayeringPartnerItem[]>([]);
  const [loadingPartners, setLoadingPartners] = useState(false);

  const [result, setResult] = useState<LayeringSimulateResponse | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingLayering, setSavingLayering] = useState(false);
  const [savedLayeringHash, setSavedLayeringHash] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [layeringVote, setLayeringVote] = useState<UserFeedbackVote | null>(null);
  const [layeringAggregate, setLayeringAggregate] = useState<FeedbackAggregateCount | null>(null);
  const [votingLayering, setVotingLayering] = useState(false);

  const loadPerfumeSummaryById = useCallback(
    async (perfumeId: string): Promise<PerfumeSummary | null> => {
      const detail = await getPerfumeDetail(perfumeId);
      if (!detail) return null;
      return {
        perfume_id: detail.perfume_id,
        slug: detail.slug,
        name: detail.name,
        brand: detail.brand,
        year: detail.year,
        gender: detail.gender,
        concentration_type: detail.concentration_type,
        is_oriental_house: detail.is_oriental_house,
        olfactory_family: detail.olfactory_family,
        top_accords: detail.accords.slice(0, 3).map((a) => a.name),
        rating_score: detail.community.rating_score,
        rating_votes: detail.community.rating_votes,
        longevity_score: detail.community.longevity_score,
        sillage_score: detail.community.sillage_score,
        dominant_season: detail.seasonality.dominant_season,
        popularity_magnitude: detail.community.popularity_magnitude,
        pricing: detail.pricing,
      };
    },
    []
  );

  // Preload Base & optional Top perfume when opened from /parfum/[id] -> "Tester en Layering" or "Simuler ce duo"
  useEffect(() => {
    if (!initialBaseId && !initialTopId) return;
    let active = true;
    const pairKey = `${initialBaseId ?? ""}:${initialTopId ?? ""}`;
    Promise.all([
      initialBaseId ? loadPerfumeSummaryById(initialBaseId) : Promise.resolve(null),
      initialTopId ? loadPerfumeSummaryById(initialTopId) : Promise.resolve(null),
    ]).then(([baseSummary, topSummary]) => {
      if (!active) return;
      if (baseSummary) setBasePerfume(baseSummary);
      if (topSummary) setTopPerfume(topSummary);
      if (baseSummary && topSummary && autoSimulatedPairRef.current !== pairKey) {
        autoSimulatedPairRef.current = pairKey;
        void runSimulation(baseSummary.perfume_id, topSummary.perfume_id, 60);
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBaseId, initialTopId, loadPerfumeSummaryById]);

  const fetchPartnerSuggestions = useCallback(async (perfumeId: string, attarPref: boolean) => {
    setLoadingPartners(true);
    try {
      const res = await suggestLayeringPartners(perfumeId, {
        limit: 4,
        prefer_attar_or_extrait: attarPref,
      });
      setPartners(res.partners);
    } catch {
      setPartners([]);
    } finally {
      setLoadingPartners(false);
    }
  }, []);

  useEffect(() => {
    if (!basePerfume) {
      setPartners([]);
      return;
    }
    fetchPartnerSuggestions(basePerfume.perfume_id, preferAttar);
  }, [basePerfume, preferAttar, fetchPartnerSuggestions]);

  async function runSimulation(bId: string, tId: string, ratioPct = baseRatio) {
    setSimulating(true);
    setError(null);
    setSaveFeedback(null);
    try {
      let accessToken: string | null = null;
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        accessToken = data.session?.access_token ?? null;
      }
      const res = await simulateLayering(
        {
          base_perfume_id: bId,
          top_perfume_id: tId,
          base_ratio: ratioPct / 100,
          top_shap_drivers: 8,
        },
        accessToken
      );
      setResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("401") || msg.includes("403")) {
        setError(
          "Votre session a expiré. Veuillez vous reconnecter pour lancer une simulation de layering."
        );
      } else {
        setError(
          "Impossible de simuler ce layering pour le moment. Vérifiez votre connexion ou réessayez."
        );
      }
    } finally {
      setSimulating(false);
    }
  }

  const currentLayeringHash = result
    ? `layering:${result.base_perfume.perfume_id}:${result.top_perfume.perfume_id}:${Math.round(result.base_ratio * 100)}`
    : null;
  const isCurrentLayeringSaved = Boolean(
    currentLayeringHash && savedLayeringHash === currentLayeringHash
  );

  // Load community feedback aggregate + current user's vote for active layering duo
  useEffect(() => {
    if (!result || !isSupabaseConfigured()) {
      setLayeringVote(null);
      setLayeringAggregate(null);
      return;
    }
    let active = true;
    const supabase = createClient();
    const refId = result.base_perfume.perfume_id;
    const targetId = result.top_perfume.perfume_id;

    async function loadLayeringFeedback() {
      const aggMap = await fetchFeedbackAggregatesForReference("layering", refId, targetId);
      if (active) {
        setLayeringAggregate(aggMap[targetId] ?? null);
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active || !user) {
        if (active) setLayeringVote(null);
        return;
      }
      const ownMap = await fetchUserFeedbackForReference(user.id, "layering", refId, targetId);
      if (active) {
        setLayeringVote(ownMap[targetId] ?? null);
      }
    }

    loadLayeringFeedback();
    return () => {
      active = false;
    };
  }, [result]);

  async function handleVoteLayering(
    vote: 1 | -1 | null,
    reasonTag: FeedbackReasonTag | null = null
  ) {
    if (!result || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const refId = result.base_perfume.perfume_id;
    const targetId = result.top_perfume.perfume_id;
    if (!user) {
      const nextUrl = `/predicteur?tab=layering&base=${encodeURIComponent(refId)}&top=${encodeURIComponent(targetId)}`;
      router.push(`/connexion?next=${encodeURIComponent(nextUrl)}`);
      return;
    }

    const prevVote = layeringVote;
    const prevAgg = layeringAggregate;

    setVotingLayering(true);
    setLayeringVote(vote === null ? null : { vote, reason_tag: reasonTag });
    setLayeringAggregate(applyOptimisticVoteDelta(prevAgg, prevVote, vote));

    const ok = await persistRecommendationVote({
      userId: user.id,
      feedbackType: "layering",
      referencePerfumeId: refId,
      targetPerfumeId: targetId,
      vote,
      reasonTag,
    });

    if (!ok) {
      setLayeringVote(prevVote);
      setLayeringAggregate(prevAgg);
    }
    setVotingLayering(false);
  }

  async function handleSaveLayering() {
    if (!result || !currentLayeringHash || !isSupabaseConfigured()) return;
    setSavingLayering(true);
    setSaveFeedback(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setSaveFeedback("Connectez-vous pour enregistrer ce layering dans votre Garde-Robe.");
        return;
      }

      const ratioPct = Math.round(result.base_ratio * 100);
      const formulaLabel =
        `Layering · ${result.base_perfume.name} × ${result.top_perfume.name} (${Math.round(result.harmony_score)}%)`.slice(
          0,
          120
        );
      const bridgeNoteNames = result.bridge_notes.map((n) => n.label_fr).slice(0, 6);
      const synergyBaseNotes = Array.from(
        new Set(result.synergy_pairs.map((p) => p.base_note_fr))
      ).slice(0, 6);
      const synergyTopNotes = Array.from(
        new Set(result.synergy_pairs.map((p) => p.top_note_fr))
      ).slice(0, 6);

      const lonScore = Math.min(
        5,
        Math.max(1, Number(result.combined_prediction.longevity.score.toFixed(2)))
      );
      const silScore = Math.min(
        4,
        Math.max(1, Number(result.combined_prediction.sillage.score.toFixed(2)))
      );

      const { error: saveErr } = await supabase.from("saved_predictions").upsert(
        {
          user_id: user.id,
          formula_hash: currentLayeringHash,
          formula_label: formulaLabel,
          olfactory_family: result.base_perfume.olfactory_family,
          concentration_type: result.base_perfume.concentration_type,
          gender: "unisex",
          top_notes: synergyTopNotes,
          middle_notes: bridgeNoteNames,
          base_notes: synergyBaseNotes,
          accords: {
            harmony_score: Math.round(result.harmony_score),
            base_ratio_pct: ratioPct,
          },
          longevity_score: lonScore,
          longevity_label: result.combined_prediction.longevity.label,
          sillage_score: silScore,
          sillage_label: result.combined_prediction.sillage.label,
          dominant_season: result.combined_prediction.seasonality.dominant_season,
          dominant_daypart: result.combined_prediction.seasonality.dominant_daypart,
          created_at: new Date().toISOString(),
        },
        { onConflict: "user_id,formula_hash" }
      );

      if (saveErr) {
        setSaveFeedback("Impossible d'enregistrer ce layering pour le moment.");
      } else {
        setSavedLayeringHash(currentLayeringHash);
        setSaveFeedback("Layering enregistré dans l'onglet Prédictions IA de votre Garde-Robe.");
      }
    } catch {
      setSaveFeedback("Impossible d'enregistrer ce layering pour le moment.");
    } finally {
      setSavingLayering(false);
    }
  }

  async function handleQuickDuo(baseId: string, topId: string) {
    setError(null);
    setSimulating(true);
    try {
      const [b, t] = await Promise.all([
        loadPerfumeSummaryById(baseId),
        loadPerfumeSummaryById(topId),
      ]);
      if (b) setBasePerfume(b);
      if (t) setTopPerfume(t);
      if (b && t) {
        await runSimulation(b.perfume_id, t.perfume_id, baseRatio);
      }
    } finally {
      setSimulating(false);
    }
  }

  async function handleSelectPartner(partner: LayeringPartnerItem) {
    const summary: PerfumeSummary = {
      perfume_id: partner.perfume_id,
      slug: partner.slug,
      name: partner.name,
      brand: partner.brand,
      year: partner.year,
      gender: partner.gender,
      concentration_type: partner.concentration_type,
      is_oriental_house: true,
      olfactory_family: partner.olfactory_family,
      top_accords: [],
      rating_score: partner.rating_score,
      rating_votes: 0,
      longevity_score: partner.longevity_score,
      sillage_score: partner.sillage_score,
      dominant_season: null,
      popularity_magnitude: 0,
      pricing: null,
    };

    if (!basePerfume) return;
    if (partner.recommended_role === "base") {
      const prevBase = basePerfume;
      setBasePerfume(summary);
      setTopPerfume(prevBase);
      await runSimulation(summary.perfume_id, prevBase.perfume_id, baseRatio);
    } else {
      setTopPerfume(summary);
      await runSimulation(basePerfume.perfume_id, summary.perfume_id, baseRatio);
    }
  }

  function handleSwap() {
    if (!basePerfume && !topPerfume) return;
    const prevBase = basePerfume;
    const prevTop = topPerfume;
    setBasePerfume(prevTop);
    setTopPerfume(prevBase);
    if (prevTop && prevBase) {
      runSimulation(prevTop.perfume_id, prevBase.perfume_id, baseRatio);
    }
  }

  return (
    <div className="space-y-8">
      {/* Dual Perfume Picker + Ratio Slider */}
      <GlassCard padding="lg" className="relative z-30 space-y-6 overflow-visible">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
              <Layers className="h-3.5 w-3.5" />
              Art du Layering Oriental • Affinité Statistique &amp; Simulation IA
            </span>
            <h2 className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
              Superposez <span className="italic text-gold-gradient">deux créations</span> et mesurez
              leur harmonie
            </h2>
            <p className="mt-1.5 text-sm text-slate-300 max-w-3xl">
              Sélectionnez une <strong>1re couche (Base fixatrice)</strong> et une{" "}
              <strong>2e couche (Superposition)</strong> : notre moteur analyse les synergies de notes
              apprises sur <span className="text-amber-200 font-medium">41 224 créations</span>, la
              complémentarité de volatilité, puis prédit la tenue et le sillage combinés.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {QUICK_DUOS.map((duo) => (
              <button
                key={duo.label}
                type="button"
                onClick={() => handleQuickDuo(duo.baseId, duo.topId)}
                className="rounded-full border border-white/14 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-300/45 hover:text-amber-100 transition-colors cursor-pointer"
                title={duo.subtitle}
              >
                ✨ {duo.label}
              </button>
            ))}
          </div>
        </div>

        {/* 2 Pickers + Swap button */}
        <div className="relative z-30 grid grid-cols-1 lg:grid-cols-11 gap-4 items-center">
          <div className="lg:col-span-5">
            <PerfumeLayerPicker
              id="layering-base-search"
              badge="1re Couche • Fondation"
              title="Parfum de Base (Attar, Extrait ou Ambré)"
              placeholder="Ex. Khamrah, Althaïr, Aoud Musk, Liquid Brun…"
              selected={basePerfume}
              onSelect={(p) => setBasePerfume(p)}
              onClear={() => {
                setBasePerfume(null);
                setResult(null);
              }}
            />
          </div>

          <div className="lg:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              disabled={!basePerfume && !topPerfume}
              aria-label="Inverser la Base et la Superposition"
              title="Inverser 1re couche et 2e couche"
              className="liquid-glass-btn flex h-11 w-11 items-center justify-center rounded-full text-amber-200 hover:text-amber-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <div className="lg:col-span-5">
            <PerfumeLayerPicker
              id="layering-top-search"
              badge="2e Couche • Voile Supérieur"
              title="Parfum Superposé (Épicé, Floral ou Frais)"
              placeholder="Ex. Creed Aventus, Baccarat Rouge 540, Black Saffron…"
              selected={topPerfume}
              onSelect={(p) => setTopPerfume(p)}
              onClear={() => {
                setTopPerfume(null);
                setResult(null);
              }}
            />
          </div>
        </div>

        {/* AI Oriental Partner Suggestions (when Base is selected) */}
        {basePerfume && (
          <LayeringPartnerSuggestions
            basePerfumeName={basePerfume.name}
            partners={partners}
            loading={loadingPartners}
            preferAttar={preferAttar}
            onTogglePreferAttar={() => setPreferAttar((prev) => !prev)}
            onSelectPartner={handleSelectPartner}
          />
        )}

        {/* Dosage Slider & Simulate CTA */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-t border-white/10 pt-5">
          <div className="flex-1 max-w-md space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Dosage du Layering</span>
              <span className="font-mono font-semibold text-amber-200">
                {baseRatio}% Base / {100 - baseRatio}% Superposition
              </span>
            </div>
            <input
              type="range"
              min={30}
              max={80}
              step={5}
              value={baseRatio}
              onChange={(e) => setBaseRatio(Number(e.target.value))}
              aria-label="Dosage entre la couche de base et la superposition"
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          <button
            type="button"
            disabled={simulating || !basePerfume || !topPerfume}
            onClick={() => {
              if (basePerfume && topPerfume) {
                runSimulation(basePerfume.perfume_id, topPerfume.perfume_id, baseRatio);
              }
            }}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 px-7 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_32px_-4px_rgba(245,158,11,0.6)] hover:from-amber-300 hover:to-amber-500 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {simulating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Simulation en cours…
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                Simuler ce Layering Oriental
              </>
            )}
          </button>
        </div>

        {error && (
          <p className="rounded-2xl border border-rose-400/35 bg-rose-500/15 px-4 py-3 text-xs text-rose-100">
            {error}
          </p>
        )}
      </GlassCard>

      {/* Layering Simulation Results */}
      {result && (
        <LayeringVerdictResults
          result={result}
          locale={locale}
          savingLayering={savingLayering}
          isCurrentLayeringSaved={isCurrentLayeringSaved}
          saveFeedback={saveFeedback}
          layeringVote={layeringVote}
          layeringAggregate={layeringAggregate}
          votingLayering={votingLayering}
          onSaveLayering={handleSaveLayering}
          onVoteLayering={handleVoteLayering}
          onSwap={handleSwap}
        />
      )}
    </div>
  );
}
