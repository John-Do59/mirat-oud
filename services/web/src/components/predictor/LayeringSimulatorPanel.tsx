"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Droplets,
  Layers,
  Loader2,
  Search,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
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
  searchPerfumes,
  simulateLayering,
  suggestLayeringPartners,
} from "@/lib/api";
import { CONCENTRATION_LABELS, getOlfactoryTheme } from "@/lib/olfactory";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";
import { PerfumeSuggestionsDropdown } from "@/components/glass/PerfumeSuggestionsDropdown";
import { ShapExplainabilityPanel } from "@/components/glass/ShapExplainabilityPanel";
import { RecommendationFeedbackPills } from "@/components/perfume/RecommendationFeedbackPills";

interface LayeringSimulatorPanelProps {
  initialBaseId?: string | null;
  initialTopId?: string | null;
}

const VERDICT_BADGE_STYLES: Record<string, string> = {
  "Accord Royal": "border-emerald-400/45 bg-emerald-500/18 text-emerald-100",
  "Synergie Équilibrée": "border-amber-300/45 bg-amber-400/18 text-amber-100",
  "Mariage Audacieux": "border-sky-300/45 bg-sky-500/18 text-sky-100",
  "Doublon Redondant": "border-rose-400/45 bg-rose-500/18 text-rose-100",
  "Association Risquée": "border-rose-400/45 bg-rose-500/18 text-rose-100",
};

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

function PerfumeLayerPicker({
  id,
  badge,
  title,
  placeholder,
  selected,
  onSelect,
  onClear,
}: {
  id: string;
  badge: string;
  title: string;
  placeholder: string;
  selected: PerfumeSummary | null;
  onSelect: (p: PerfumeSummary) => void;
  onClear: () => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<PerfumeSummary[]>([]);
  const [activeIdx, setActiveIdx] = useState(-1);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setItems([]);
      setActiveIdx(-1);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchPerfumes({ q: trimmed, limit: 6 });
        setItems(res.items);
        setActiveIdx(res.items.length > 0 ? 0 : -1);
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  const theme = selected ? getOlfactoryTheme(selected.olfactory_family) : null;
  const conc = selected ? CONCENTRATION_LABELS[selected.concentration_type] : null;

  return (
    <div className="glass-capsule rounded-2xl p-4 space-y-3 relative">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
            {badge}
          </span>
          <h3 className="font-display text-xl font-medium text-white">{title}</h3>
        </div>
        {selected && (
          <button
            type="button"
            onClick={() => {
              onClear();
              setQuery("");
            }}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] text-slate-300 hover:border-rose-400/45 hover:text-rose-200 transition-colors cursor-pointer"
          >
            <X className="h-3 w-3" /> Changer
          </button>
        )}
      </div>

      {selected && theme ? (
        <div className="flex items-center gap-3.5 rounded-2xl border border-amber-300/25 bg-white/[0.04] p-3">
          <div className="glass-alcove flex h-20 w-16 shrink-0 items-center justify-center rounded-xl p-1.5">
            <BottleSilhouette
              family={selected.olfactory_family}
              isOriental={selected.is_oriental_house}
              size="sm"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300/90 truncate">
              {selected.brand}
            </p>
            <p className="font-display text-xl font-semibold text-white truncate">
              {selected.name}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: theme.badgeBg,
                  border: `1px solid ${theme.badgeBorder}`,
                  color: theme.badgeText,
                }}
              >
                {theme.labelFr}
              </span>
              {conc && selected.concentration_type !== "unknown" && (
                <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-200">
                  {conc.short}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="relative z-30">
          <label htmlFor={id} className="sr-only">
            {title}
          </label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-300/80" />
          <input
            id={id}
            type="search"
            role="combobox"
            aria-expanded={open && query.trim().length >= 2}
            aria-autocomplete="list"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 180)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              else if (e.key === "ArrowDown" && items.length > 0) {
                e.preventDefault();
                setActiveIdx((prev) => (prev + 1) % items.length);
              } else if (e.key === "ArrowUp" && items.length > 0) {
                e.preventDefault();
                setActiveIdx((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
              } else if (e.key === "Enter" && activeIdx >= 0 && items[activeIdx]) {
                e.preventDefault();
                onSelect(items[activeIdx]);
                setOpen(false);
                setQuery("");
              }
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder={placeholder}
            className="glass-input w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm placeholder:text-slate-400"
          />

          {open && query.trim().length >= 2 && (
            <PerfumeSuggestionsDropdown
              items={items}
              loading={loading}
              loadingLabel="Recherche dans les 140 237 fragrances…"
              emptyMessage={`Aucun parfum trouvé pour « ${query.trim()} ».`}
              mode="select"
              actionLabel="Choisir"
              activeIndex={activeIdx}
              onActiveIndexChange={setActiveIdx}
              onSelect={(item) => {
                onSelect(item);
                setOpen(false);
                setQuery("");
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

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

  const loadPerfumeSummaryById = useCallback(async (perfumeId: string): Promise<PerfumeSummary | null> => {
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
  }, []);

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
      if (
        baseSummary &&
        topSummary &&
        autoSimulatedPairRef.current !== pairKey
      ) {
        autoSimulatedPairRef.current = pairKey;
        void runSimulation(baseSummary.perfume_id, topSummary.perfume_id, 60);
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBaseId, initialTopId, loadPerfumeSummaryById]);

  // Fetch AI Oriental layering partner suggestions whenever Base perfume changes
  const fetchPartnerSuggestions = useCallback(
    async (perfumeId: string, attarPref: boolean) => {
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
    },
    []
  );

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
        setError("Votre session a expiré. Veuillez vous reconnecter pour lancer une simulation de layering.");
      } else {
        setError("Impossible de simuler ce layering pour le moment. Vérifiez votre connexion ou réessayez.");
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
      try {
        const aggRes = await supabase
          .from("recommendation_feedback_aggregates")
          .select("up_votes, down_votes")
          .eq("feedback_type", "layering")
          .eq("reference_perfume_id", refId)
          .eq("target_perfume_id", targetId)
          .maybeSingle();
        if (active && !aggRes.error && aggRes.data) {
          setLayeringAggregate({
            up_votes: Number(aggRes.data.up_votes ?? 0),
            down_votes: Number(aggRes.data.down_votes ?? 0),
          });
        } else if (active) {
          setLayeringAggregate(null);
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active || !user) {
          if (active) setLayeringVote(null);
          return;
        }
        const ownRes = await supabase
          .from("recommendation_feedback")
          .select("vote, reason_tag")
          .eq("user_id", user.id)
          .eq("feedback_type", "layering")
          .eq("reference_perfume_id", refId)
          .eq("target_perfume_id", targetId)
          .maybeSingle();
        if (active && !ownRes.error && ownRes.data && (ownRes.data.vote === 1 || ownRes.data.vote === -1)) {
          setLayeringVote({
            vote: ownRes.data.vote,
            reason_tag: (ownRes.data.reason_tag as FeedbackReasonTag | null) ?? null,
          });
        } else if (active) {
          setLayeringVote(null);
        }
      } catch {
        // Non-blocking before migration 005 is applied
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
    if (!user) {
      router.push("/connexion?next=%2Fpredicteur%3Ftab%3Dlayering");
      return;
    }

    const refId = result.base_perfume.perfume_id;
    const targetId = result.top_perfume.perfume_id;
    const prevVote = layeringVote;
    const prevAgg = layeringAggregate ?? { up_votes: 0, down_votes: 0 };
    const upDelta = (vote === 1 ? 1 : 0) - (prevVote?.vote === 1 ? 1 : 0);
    const downDelta = (vote === -1 ? 1 : 0) - (prevVote?.vote === -1 ? 1 : 0);

    setVotingLayering(true);
    setLayeringVote(vote === null ? null : { vote, reason_tag: reasonTag });
    setLayeringAggregate({
      up_votes: Math.max(0, prevAgg.up_votes + upDelta),
      down_votes: Math.max(0, prevAgg.down_votes + downDelta),
    });

    const { error: voteErr } =
      vote === null
        ? await supabase
            .from("recommendation_feedback")
            .delete()
            .eq("user_id", user.id)
            .eq("feedback_type", "layering")
            .eq("reference_perfume_id", refId)
            .eq("target_perfume_id", targetId)
        : await supabase.from("recommendation_feedback").upsert(
            {
              user_id: user.id,
              feedback_type: "layering",
              reference_perfume_id: refId,
              target_perfume_id: targetId,
              vote,
              reason_tag: reasonTag,
            },
            { onConflict: "user_id,feedback_type,reference_perfume_id,target_perfume_id" }
          );

    if (voteErr) {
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
      const formulaLabel = `Layering · ${result.base_perfume.name} × ${result.top_perfume.name} (${Math.round(result.harmony_score)}%)`.slice(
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

      const lonScore = Math.min(5, Math.max(1, Number(result.combined_prediction.longevity.score.toFixed(2))));
      const silScore = Math.min(4, Math.max(1, Number(result.combined_prediction.sillage.score.toFixed(2))));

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
      // Partner is heavier (e.g., Attar / Extrait) -> place partner in Base and current Base on Top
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

  const formatDelta = (delta: number | null) => {
    if (delta === null) return null;
    const sign = delta >= 0 ? "+" : "";
    return `${sign}${delta.toFixed(2)}`;
  };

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
              Superposez <span className="italic text-gold-gradient">deux créations</span> et mesurez leur harmonie
            </h2>
            <p className="mt-1.5 text-sm text-slate-300 max-w-3xl">
              Sélectionnez une <strong>1re couche (Base fixatrice)</strong> et une{" "}
              <strong>2e couche (Superposition)</strong> : notre moteur analyse les synergies de notes apprises sur{" "}
              <span className="text-amber-200 font-medium">41 224 créations</span>, la complémentarité de volatilité, puis prédit la tenue et le sillage combinés.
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
          <div className="border-t border-white/10 pt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-300" />
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-200">
                  Partenaires Orientaux suggérés pour {basePerfume.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreferAttar((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  preferAttar
                    ? "border-amber-300/45 bg-amber-400/18 text-amber-100"
                    : "border-white/14 bg-white/[0.04] text-slate-300 hover:border-amber-300/35"
                }`}
              >
                <Droplets className="h-3.5 w-3.5" />
                Prioriser Attars / Huiles &amp; Extraits
              </button>
            </div>

            {loadingPartners ? (
              <p className="flex items-center gap-2 text-xs text-slate-400 py-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
                Analyse des 7 540 créations orientales compatibles…
              </p>
            ) : partners.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {partners.map((partner) => (
                  <button
                    key={partner.perfume_id}
                    type="button"
                    onClick={() => handleSelectPartner(partner)}
                    className="glass-capsule rounded-2xl p-3.5 text-left flex flex-col justify-between gap-2.5 hover:border-amber-300/45 transition-all cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300/90 truncate">
                          {partner.brand}
                        </p>
                        <p className="font-display text-lg font-semibold text-white truncate">
                          {partner.name}
                        </p>
                        <span className="inline-block mt-0.5 rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-300">
                          {partner.recommended_role === "base" ? "Conseillé en Base" : "Conseillé en Top"}
                          {partner.concentration_type !== "unknown"
                            ? ` • ${CONCENTRATION_LABELS[partner.concentration_type]?.short || ""}`
                            : ""}
                        </span>
                      </div>
                      <DupeMatchRing similarityScore={partner.harmony_score / 100} size={50} />
                    </div>
                    {partner.top_synergy_fr && (
                      <p className="text-[11px] text-emerald-200 truncate">
                        Synergie : {partner.top_synergy_fr}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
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
        <div className="space-y-6">
          {/* Harmony Verdict + 4 Sub-Scores + Ritual */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <GlassCard padding="lg" className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <DupeMatchRing similarityScore={result.harmony_score / 100} size={86} />
                  <div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                        VERDICT_BADGE_STYLES[result.verdict] || VERDICT_BADGE_STYLES["Synergie Équilibrée"]
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {result.verdict}
                    </span>
                    <h3 className="font-display mt-1.5 text-2xl sm:text-3xl font-medium text-white">
                      {result.base_perfume.name}{" "}
                      <span className="italic text-gold-gradient">×</span>{" "}
                      {result.top_perfume.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-300">{result.verdict_summary_fr}</p>
                  </div>
                </div>

                {isSupabaseConfigured() && (
                  <button
                    type="button"
                    disabled={savingLayering}
                    onClick={handleSaveLayering}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                      isCurrentLayeringSaved
                        ? "border-emerald-400/45 bg-emerald-500/18 text-emerald-100"
                        : "border-amber-300/40 bg-amber-400/14 text-amber-100 hover:bg-amber-400/24"
                    }`}
                  >
                    {savingLayering ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isCurrentLayeringSaved ? (
                      <BookmarkCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    {isCurrentLayeringSaved ? "Layering sauvegardé" : "Sauvegarder ce layering"}
                  </button>
                )}
              </div>

              {saveFeedback && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-2.5 text-xs text-emerald-100">
                  <span>{saveFeedback}</span>
                  {isCurrentLayeringSaved && (
                    <Link
                      href="/garde-robe?tab=predictions"
                      className="font-semibold text-amber-200 underline underline-offset-2 hover:text-amber-100"
                    >
                      Voir ma Garde-Robe →
                    </Link>
                  )}
                </div>
              )}

              {isSupabaseConfigured() && (
                <div className="border-t border-white/10 pt-3">
                  <RecommendationFeedbackPills
                    feedbackType="layering"
                    locale={locale}
                    userVote={layeringVote}
                    aggregate={layeringAggregate}
                    busy={votingLayering}
                    onVote={handleVoteLayering}
                  />
                </div>
              )}

              {/* 4 Transparent Sub-Scores */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 tabular-nums">
                {[
                  { label: "Synergie Olfactive (PMI)", score: result.breakdown.synergy_npmi },
                  { label: "Notes Ponts Communes", score: result.breakdown.bridge_notes },
                  { label: "Architecture de Volatilité", score: result.breakdown.volatility_architecture },
                  { label: "Complémentarité (Anti-Doublon)", score: result.breakdown.anti_redundancy },
                ].map((metric) => (
                  <div key={metric.label} className="glass-capsule rounded-2xl p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">{metric.label}</span>
                      <span className="font-semibold text-white">{Math.round(metric.score)}/100</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-300 to-emerald-300"
                        style={{ width: `${Math.max(6, Math.min(100, metric.score))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Bridge Notes & Learned Synergies */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-white/10 pt-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-200">
                    Notes Ponts ({result.bridge_notes.length})
                  </p>
                  {result.bridge_notes.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {result.bridge_notes.map((n) => (
                        <span
                          key={n.canonical_id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/12 px-3 py-1 text-xs font-medium text-amber-100"
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: n.orb_color_hex }}
                          />
                          {n.label_fr}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Aucune note pont partagée — contraste net entre les deux couches.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300">
                    Synergies Confirmées par la Data
                  </p>
                  {result.synergy_pairs.length > 0 ? (
                    <ul className="space-y-1.5 text-xs text-slate-200">
                      {result.synergy_pairs.map((pair) => (
                        <li
                          key={`${pair.base_note_id}-${pair.top_note_id}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5"
                        >
                          <span>
                            {pair.base_note_fr} × {pair.top_note_fr}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-emerald-200">
                            +{pair.npmi.toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Association originale à dominante neutre.
                    </p>
                  )}
                </div>
              </div>

              {/* Warnings if any */}
              {result.warnings_fr.length > 0 && (
                <div className="space-y-2 border-t border-white/10 pt-4">
                  {result.warnings_fr.map((warn) => (
                    <p
                      key={warn}
                      className="flex items-start gap-2 rounded-2xl border border-amber-300/35 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-100"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
                      <span>{warn}</span>
                    </p>
                  ))}
                </div>
              )}
            </GlassCard>

            {/* Right: Application Ritual + Performance Deltas */}
            <GlassCard padding="lg" className="lg:col-span-5 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
                    <Droplets className="h-3.5 w-3.5" />
                    Rituel d&apos;Application Conseillé
                  </span>
                  <h3 className="font-display mt-1 text-2xl font-medium text-white">
                    Comment superposer ce duo
                  </h3>
                </div>

                {result.ritual.should_swap_order && result.ritual.swap_reason_fr && (
                  <div className="rounded-2xl border border-amber-300/40 bg-amber-400/15 p-3.5 text-xs text-amber-100 space-y-2">
                    <p>{result.ritual.swap_reason_fr}</p>
                    <button
                      type="button"
                      onClick={handleSwap}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 cursor-pointer"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      Inverser et recalculer
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="glass-capsule rounded-2xl p-3">
                    <p className="text-[10px] uppercase tracking-wider text-amber-300/90">Base (1er)</p>
                    <p className="font-medium text-white mt-0.5 truncate">{result.base_perfume.name}</p>
                    <p className="text-slate-300 mt-1">{result.ritual.base_dosage_fr}</p>
                  </div>
                  <div className="glass-capsule rounded-2xl p-3">
                    <p className="text-[10px] uppercase tracking-wider text-sky-300/90">Top (2e)</p>
                    <p className="font-medium text-white mt-0.5 truncate">{result.top_perfume.name}</p>
                    <p className="text-slate-300 mt-1">{result.ritual.top_dosage_fr}</p>
                  </div>
                </div>

                <ol className="space-y-2.5 text-xs text-slate-200">
                  {result.ritual.steps_fr.map((step) => (
                    <li key={step} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Combined Performance Deltas vs Base & Top */}
              <div className="border-t border-white/10 pt-4 space-y-2 tabular-nums">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Impact estimé du Layering
                </p>
                <div className="flex flex-wrap gap-2 text-xs">
                  {result.longevity_delta_vs_base !== null && (
                    <span className="rounded-full border border-white/14 bg-white/[0.05] px-3 py-1 text-slate-200">
                      Tenue vs {result.base_perfume.name} :{" "}
                      <strong
                        className={
                          result.longevity_delta_vs_base >= 0 ? "text-emerald-300" : "text-rose-300"
                        }
                      >
                        {formatDelta(result.longevity_delta_vs_base)}
                      </strong>
                    </span>
                  )}
                  {result.sillage_delta_vs_base !== null && (
                    <span className="rounded-full border border-white/14 bg-white/[0.05] px-3 py-1 text-slate-200">
                      Sillage vs {result.base_perfume.name} :{" "}
                      <strong
                        className={
                          result.sillage_delta_vs_base >= 0 ? "text-emerald-300" : "text-rose-300"
                        }
                      >
                        {formatDelta(result.sillage_delta_vs_base)}
                      </strong>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 pt-1 text-xs">
                  <Link
                    href={`/parfum/${result.base_perfume.perfume_id}`}
                    className="text-amber-200 hover:text-amber-100 underline underline-offset-4"
                  >
                    Fiche {result.base_perfume.name} →
                  </Link>
                  <Link
                    href={`/parfum/${result.top_perfume.perfume_id}`}
                    className="text-amber-200 hover:text-amber-100 underline underline-offset-4"
                  >
                    Fiche {result.top_perfume.name} →
                  </Link>
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Full Counterfactual CatBoost + TreeSHAP Performance Panel (100% DRY reuse!) */}
          <ShapExplainabilityPanel prediction={result.combined_prediction} />
        </div>
      )}
    </div>
  );
}
