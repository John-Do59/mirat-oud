"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  ArrowLeft,
  Award,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  GitCompareArrows,
  Heart,
  Layers,
  Loader2,
  Star,
  Wind,
} from "lucide-react";
import type {
  ConcentrationType,
  DupeItem,
  DupeSearchResponse,
  FeedbackAggregateCount,
  FeedbackReasonTag,
  LayeringSuggestionsResponse,
  PerformancePredictResponse,
  PerfumeDetail,
  UserFeedbackVote,
} from "@/lib/types";
import {
  CONCENTRATION_LABELS,
  getConcentrationLabel,
  getFamilyLabel,
  getGenderLabel,
  getOlfactoryTheme,
} from "@/lib/olfactory";
import {
  extractBrandStory,
  generateSommelierPortrait,
  getWearingGuide,
} from "@/lib/editorial";
import { getFamilySlug, slugifyBrand } from "@/lib/seo";
import { getOrientalDupes } from "@/lib/api";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { PerfumeFloatingStage } from "@/components/perfume/PerfumeFloatingStage";
import { PerfumeStorySection } from "@/components/perfume/PerfumeStorySection";
import { PerfumePyramidSection } from "@/components/perfume/PerfumePyramidSection";
import { PerfumeDupesSection } from "@/components/perfume/PerfumeDupesSection";
import { PerfumeLayeringSection } from "@/components/perfume/PerfumeLayeringSection";
import { ShapExplainabilityPanel } from "@/components/glass/ShapExplainabilityPanel";

interface PerfumeDetailClientProps {
  perfume: PerfumeDetail;
  initialDupes: DupeSearchResponse | null;
  prediction: PerformancePredictResponse | null;
  layeringSuggestions?: LayeringSuggestionsResponse | null;
}

type CollectionStatus = "favorite" | "owned" | "wishlist" | "tested";

const COLLECTION_STATUS_OPTIONS: { value: CollectionStatus; label: string }[] = [
  { value: "favorite", label: "Coup de cœur" },
  { value: "owned", label: "Dans ma collection" },
  { value: "wishlist", label: "Envie / Wishlist" },
  { value: "tested", label: "Déjà testé" },
];

export function PerfumeDetailClient({
  perfume,
  initialDupes,
  prediction,
  layeringSuggestions = null,
}: PerfumeDetailClientProps) {
  const locale = useLocale() as AppLocale;
  const isEn = locale === "en";
  const numLocale = isEn ? "en-US" : "fr-FR";
  const router = useRouter();
  const theme = getOlfactoryTheme(perfume.olfactory_family);
  const conc = CONCENTRATION_LABELS[perfume.concentration_type] ?? CONCENTRATION_LABELS.unknown;

  const collectionStatusOptions = isEn
    ? ([
        { value: "favorite", label: "Favorite" },
        { value: "owned", label: "In my collection" },
        { value: "wishlist", label: "Wishlist" },
        { value: "tested", label: "Tested" },
      ] as const)
    : COLLECTION_STATUS_OPTIONS;

  // Editorial Storytelling derived from real DuckDB fields
  const sommelierPortrait = useMemo(
    () => generateSommelierPortrait(perfume, locale),
    [perfume, locale]
  );
  const brandStory = useMemo(() => extractBrandStory(perfume.description), [perfume.description]);
  const wearingGuide = useMemo(() => getWearingGuide(perfume, locale), [perfume, locale]);

  // Dupe Match state
  const [dupeData, setDupeData] = useState<DupeSearchResponse | null>(initialDupes);
  const [selectedConc, setSelectedConc] = useState<ConcentrationType | "all">("all");
  const [loadingDupes, setLoadingDupes] = useState(false);
  const [dupeError, setDupeError] = useState<string | null>(null);

  // Supabase auth & wardrobe state
  const [userId, setUserId] = useState<string | null>(null);
  const [savedStatus, setSavedStatus] = useState<CollectionStatus | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<CollectionStatus>("favorite");
  const [savingPerfume, setSavingPerfume] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Saved dupes tracking
  const [savedDupeIds, setSavedDupeIds] = useState<Set<string>>(new Set());
  const [savingDupeId, setSavingDupeId] = useState<string | null>(null);

  // Community micro-feedback state (Data Flywheel)
  const [userFeedbackMap, setUserFeedbackMap] = useState<Record<string, UserFeedbackVote>>({});
  const [feedbackAggregatesMap, setFeedbackAggregatesMap] = useState<
    Record<string, FeedbackAggregateCount>
  >({});
  const [votingDupeId, setVotingDupeId] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    const supabase = createClient();

    async function loadUserState() {
      // 1. Load public anonymous feedback aggregates (works for all visitors, zero PII)
      try {
        const aggRes = await supabase
          .from("recommendation_feedback_aggregates")
          .select("target_perfume_id, up_votes, down_votes")
          .eq("feedback_type", "dupe")
          .eq("reference_perfume_id", perfume.perfume_id);
        if (active && !aggRes.error && aggRes.data) {
          const nextAgg: Record<string, FeedbackAggregateCount> = {};
          for (const row of aggRes.data) {
            nextAgg[String(row.target_perfume_id)] = {
              up_votes: Number(row.up_votes ?? 0),
              down_votes: Number(row.down_votes ?? 0),
            };
          }
          setFeedbackAggregatesMap(nextAgg);
        }
      } catch {
        // Non-blocking: degrades cleanly before migration 005 is applied
      }

      // 2. Load authenticated user's wardrobe, saved dupes & own votes
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active || !user) return;
      setUserId(user.id);

      const [perfumeRes, dupesRes, feedbackRes] = await Promise.all([
        supabase
          .from("saved_perfumes")
          .select("collection_status")
          .eq("user_id", user.id)
          .eq("perfume_id", perfume.perfume_id)
          .maybeSingle(),
        supabase
          .from("saved_dupes")
          .select("dupe_perfume_id")
          .eq("user_id", user.id)
          .eq("reference_perfume_id", perfume.perfume_id),
        supabase
          .from("recommendation_feedback")
          .select("target_perfume_id, vote, reason_tag")
          .eq("user_id", user.id)
          .eq("feedback_type", "dupe")
          .eq("reference_perfume_id", perfume.perfume_id),
      ]);

      if (!active) return;
      if (perfumeRes.data?.collection_status) {
        const st = perfumeRes.data.collection_status as CollectionStatus;
        setSavedStatus(st);
        setSelectedStatus(st);
      }
      if (dupesRes.data) {
        setSavedDupeIds(new Set(dupesRes.data.map((r) => r.dupe_perfume_id)));
      }
      if (!feedbackRes.error && feedbackRes.data) {
        const nextVotes: Record<string, UserFeedbackVote> = {};
        for (const row of feedbackRes.data) {
          if (row.vote === 1 || row.vote === -1) {
            nextVotes[String(row.target_perfume_id)] = {
              vote: row.vote,
              reason_tag: (row.reason_tag as FeedbackReasonTag | null) ?? null,
            };
          }
        }
        setUserFeedbackMap(nextVotes);
      }
    }

    loadUserState();
    return () => {
      active = false;
    };
  }, [perfume.perfume_id]);

  async function handleFilterDupeConc(concFilter: ConcentrationType | "all") {
    setSelectedConc(concFilter);
    setLoadingDupes(true);
    setDupeError(null);
    try {
      const res = await getOrientalDupes(perfume.perfume_id, {
        limit: 12,
        concentration_type: concFilter === "all" ? undefined : concFilter,
      });
      setDupeData(res);
    } catch {
      setDupeError("Impossible de charger les alternatives orientales pour cette concentration.");
    } finally {
      setLoadingDupes(false);
    }
  }

  async function handleSavePerfume(statusToSave: CollectionStatus) {
    if (!userId) {
      router.push(`/connexion?next=${encodeURIComponent(`/parfum/${perfume.perfume_id}`)}`);
      return;
    }
    setSavingPerfume(true);
    setSaveMessage(null);
    const supabase = createClient();
    const { error } = await supabase.from("saved_perfumes").upsert(
      {
        user_id: userId,
        perfume_id: perfume.perfume_id,
        perfume_name: perfume.name,
        brand_name: perfume.brand,
        olfactory_family: perfume.olfactory_family,
        collection_status: statusToSave,
      },
      { onConflict: "user_id,perfume_id" }
    );
    setSavingPerfume(false);
    if (error) {
      setSaveMessage("Erreur lors de l'enregistrement.");
    } else {
      setSavedStatus(statusToSave);
      setSelectedStatus(statusToSave);
      setSaveMessage("Enregistré dans votre Garde-Robe.");
    }
  }

  async function handleRemovePerfume() {
    if (!userId) return;
    setSavingPerfume(true);
    setSaveMessage(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("saved_perfumes")
      .delete()
      .eq("user_id", userId)
      .eq("perfume_id", perfume.perfume_id);
    setSavingPerfume(false);
    if (!error) {
      setSavedStatus(null);
      setSaveMessage("Retiré de votre Garde-Robe.");
    }
  }

  async function handleToggleSaveDupe(dupe: DupeItem) {
    if (!userId) {
      router.push(`/connexion?next=${encodeURIComponent(`/parfum/${perfume.perfume_id}`)}`);
      return;
    }
    setSavingDupeId(dupe.perfume_id);
    const supabase = createClient();
    const alreadySaved = savedDupeIds.has(dupe.perfume_id);

    if (alreadySaved) {
      const { error } = await supabase
        .from("saved_dupes")
        .delete()
        .eq("user_id", userId)
        .eq("reference_perfume_id", perfume.perfume_id)
        .eq("dupe_perfume_id", dupe.perfume_id);
      if (!error) {
        setSavedDupeIds((prev) => {
          const next = new Set(prev);
          next.delete(dupe.perfume_id);
          return next;
        });
      }
    } else {
      const { error } = await supabase.from("saved_dupes").upsert(
        {
          user_id: userId,
          reference_perfume_id: perfume.perfume_id,
          reference_perfume_name: perfume.name,
          reference_brand: perfume.brand,
          dupe_perfume_id: dupe.perfume_id,
          dupe_perfume_name: dupe.name,
          dupe_brand: dupe.brand,
          similarity_score: dupe.similarity_score,
          shared_notes: dupe.shared_notes.slice(0, 12),
          estimated_savings_eur:
            dupe.pricing_comparison?.estimated_savings_eur &&
            dupe.pricing_comparison.estimated_savings_eur > 0
              ? dupe.pricing_comparison.estimated_savings_eur
              : null,
          price_ratio:
            dupe.pricing_comparison?.price_ratio && dupe.pricing_comparison.price_ratio > 0
              ? dupe.pricing_comparison.price_ratio
              : null,
        },
        { onConflict: "user_id,reference_perfume_id,dupe_perfume_id" }
      );
      if (!error) {
        setSavedDupeIds((prev) => new Set(prev).add(dupe.perfume_id));
      } else {
        setSaveMessage("Impossible d'enregistrer ce duel dans votre Garde-Robe.");
      }
    }
    setSavingDupeId(null);
  }

  async function handleVoteDupe(
    targetPerfumeId: string,
    vote: 1 | -1 | null,
    reasonTag: FeedbackReasonTag | null = null
  ) {
    if (!userId) {
      router.push(`/connexion?next=${encodeURIComponent(`/parfum/${perfume.perfume_id}#dupes-orientaux`)}`);
      return;
    }
    if (!isSupabaseConfigured()) return;

    const prevVote = userFeedbackMap[targetPerfumeId] ?? null;
    const prevAgg = feedbackAggregatesMap[targetPerfumeId] ?? { up_votes: 0, down_votes: 0 };

    // Optimistic update on user vote + anonymous aggregate counters
    const upDelta = (vote === 1 ? 1 : 0) - (prevVote?.vote === 1 ? 1 : 0);
    const downDelta = (vote === -1 ? 1 : 0) - (prevVote?.vote === -1 ? 1 : 0);

    setVotingDupeId(targetPerfumeId);
    setUserFeedbackMap((prev) => {
      const next = { ...prev };
      if (vote === null) {
        delete next[targetPerfumeId];
      } else {
        next[targetPerfumeId] = { vote, reason_tag: reasonTag };
      }
      return next;
    });
    setFeedbackAggregatesMap((prev) => ({
      ...prev,
      [targetPerfumeId]: {
        up_votes: Math.max(0, prevAgg.up_votes + upDelta),
        down_votes: Math.max(0, prevAgg.down_votes + downDelta),
      },
    }));

    const supabase = createClient();
    const { error } =
      vote === null
        ? await supabase
            .from("recommendation_feedback")
            .delete()
            .eq("user_id", userId)
            .eq("feedback_type", "dupe")
            .eq("reference_perfume_id", perfume.perfume_id)
            .eq("target_perfume_id", targetPerfumeId)
        : await supabase.from("recommendation_feedback").upsert(
            {
              user_id: userId,
              feedback_type: "dupe",
              reference_perfume_id: perfume.perfume_id,
              target_perfume_id: targetPerfumeId,
              vote,
              reason_tag: reasonTag,
            },
            { onConflict: "user_id,feedback_type,reference_perfume_id,target_perfume_id" }
          );

    if (error) {
      // Revert optimistic state if persistence failed
      setUserFeedbackMap((prev) => {
        const next = { ...prev };
        if (prevVote) {
          next[targetPerfumeId] = prevVote;
        } else {
          delete next[targetPerfumeId];
        }
        return next;
      });
      setFeedbackAggregatesMap((prev) => ({
        ...prev,
        [targetPerfumeId]: prevAgg,
      }));
    }
    setVotingDupeId(null);
  }

  return (
    <div className="relative">
      <AmbientOrbs family={perfume.olfactory_family} />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-20 space-y-8">
        {/* Breadcrumb */}
        <nav
          aria-label={isEn ? "Breadcrumb" : "Fil d'Ariane"}
          className="flex flex-wrap items-center gap-2 text-xs text-slate-400"
        >
          <Link
            href="/explorer"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1.5 text-slate-200 hover:border-amber-300/40 hover:text-amber-200 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isEn ? "Catalog" : "Catalogue"}
          </Link>
          <span>/</span>
          <Link
            href={`/familles/${getFamilySlug(perfume.olfactory_family)}`}
            className="hover:text-amber-200 transition-colors"
          >
            {getFamilyLabel(theme, locale)}
          </Link>
          <span>/</span>
          <span className="text-slate-200 truncate max-w-[260px]">{perfume.name}</span>
        </nav>

        {/* HERO HAUTE PARFUMERIE — Editorial Storytelling × Neo-Glassmorphism */}
        <GlassCard padding="lg" className="relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Interactive Floating Flacon & Real Orbiting Ingredients Stage */}
            <div className="lg:col-span-4">
              <PerfumeFloatingStage
                perfumeName={perfume.name}
                brandName={perfume.brand}
                family={perfume.olfactory_family}
                isOriental={perfume.is_oriental_house}
                pyramid={perfume.pyramid}
                locale={locale}
              />
            </div>

            {/* Identity + Sommelier Portrait + Metrics + Actions */}
            <div className="lg:col-span-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    conc.highlight
                      ? "border border-amber-300/45 bg-amber-400/20 text-amber-100"
                      : "border border-white/15 bg-white/[0.06] text-slate-200"
                  }`}
                >
                  {getConcentrationLabel(perfume.concentration_type, locale)}
                </span>
                <span className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-xs text-slate-300">
                  {getGenderLabel(perfume.gender, locale)}
                </span>
                {perfume.year && (
                  <span className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-xs text-slate-300">
                    {isEn ? `Launched ${perfume.year}` : `Création ${perfume.year}`}
                  </span>
                )}
                <span className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-xs text-amber-200/90">
                  {wearingGuide.presenceLabel}
                </span>
                {perfume.pricing &&
                  perfume.pricing.price_per_100ml_eur !== null &&
                  perfume.pricing.confidence !== "none" && (
                    <span className="tabular-nums rounded-full border border-amber-300/35 bg-amber-500/12 px-3 py-1 text-xs font-medium text-amber-100">
                      {isEn
                        ? `Est. price: ~€${Math.round(perfume.pricing.price_per_100ml_eur)} / 100 ml`
                        : `Prix indicatif : ~${Math.round(perfume.pricing.price_per_100ml_eur)} € / 100 ml`}
                    </span>
                  )}
              </div>

              <div>
                <Link
                  href={`/maisons/${slugifyBrand(perfume.brand)}`}
                  className="text-xs font-semibold uppercase tracking-[0.26em] text-amber-300/90 hover:text-amber-200 transition-colors"
                >
                  {perfume.brand}
                </Link>
                <h1 className="font-display mt-1 text-4xl sm:text-5xl font-medium tracking-[0.01em] leading-[1.06] text-white">
                  {perfume.name}
                </h1>
                {perfume.perfumers && (
                  <p className="mt-2 text-xs text-slate-400">
                    {isEn ? "Perfumer(s):" : "Parfumeur(s) :"}{" "}
                    <span className="text-slate-200">{perfume.perfumers}</span>
                    {perfume.collection ? ` • Collection ${perfume.collection}` : ""}
                  </p>
                )}
              </div>

              {/* Sommelier Portrait */}
              <blockquote className="border-l-2 border-amber-400/55 pl-4 py-1">
                <p className="font-display italic text-xl sm:text-[22px] leading-relaxed text-slate-100/95">
                  {isEn ? `“${sommelierPortrait}”` : `« ${sommelierPortrait} »`}
                </p>
              </blockquote>

              {/* Community Metrics Strip */}
              <div className="tabular-nums grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="glass-capsule rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Star className="h-3.5 w-3.5 text-amber-300" />
                    {isEn ? "Community Rating" : "Note Communauté"}
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-2xl font-semibold text-white">
                      {perfume.community.rating_score
                        ? perfume.community.rating_score.toFixed(2)
                        : "—"}
                    </span>
                    <span className="text-[11px] text-slate-400">/ 5</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {perfume.community.rating_votes.toLocaleString(numLocale)} votes
                  </p>
                </div>

                <div className="glass-capsule rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-amber-300" />
                    {isEn ? "Longevity" : "Tenue"}
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-2xl font-semibold text-white">
                      {perfume.community.longevity_score
                        ? perfume.community.longevity_score.toFixed(2)
                        : "—"}
                    </span>
                    <span className="text-[11px] text-slate-400">/ 5</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {perfume.community.longevity_votes.toLocaleString(numLocale)}{" "}
                    {isEn ? "reviews" : "avis"}
                  </p>
                </div>

                <div className="glass-capsule rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Wind className="h-3.5 w-3.5 text-sky-300" />
                    Sillage
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-2xl font-semibold text-white">
                      {perfume.community.sillage_score
                        ? perfume.community.sillage_score.toFixed(2)
                        : "—"}
                    </span>
                    <span className="text-[11px] text-slate-400">/ 4</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {perfume.community.sillage_votes.toLocaleString(numLocale)}{" "}
                    {isEn ? "reviews" : "avis"}
                  </p>
                </div>

                <div className="glass-capsule rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Award className="h-3.5 w-3.5 text-emerald-300" />
                    {isEn ? "Price Value" : "Qualité / Prix"}
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-2xl font-semibold text-white">
                      {wearingGuide.valueScore ? wearingGuide.valueScore.toFixed(2) : "—"}
                    </span>
                    <span className="text-[11px] text-slate-400">/ 5</span>
                  </div>
                  <p className="text-[10px] text-slate-400 truncate">
                    {wearingGuide.valueLabel || (isEn ? "Not rated" : "Non évalué")}
                  </p>
                </div>
              </div>

              {/* Garde-Robe Action Bar */}
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
                <label htmlFor="wardrobe-status" className="sr-only">
                  {isEn ? "Wardrobe status" : "Statut dans la Garde-Robe"}
                </label>
                <select
                  id="wardrobe-status"
                  value={selectedStatus}
                  onChange={(e) => {
                    const next = e.target.value as CollectionStatus;
                    setSelectedStatus(next);
                    if (savedStatus) {
                      handleSavePerfume(next);
                    }
                  }}
                  className="glass-input rounded-full px-3.5 py-2 text-xs font-medium cursor-pointer"
                >
                  {collectionStatusOptions.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#0d101b] text-white">
                      {opt.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={savingPerfume}
                  onClick={() => handleSavePerfume(selectedStatus)}
                  className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-gradient-to-r from-amber-500/90 to-amber-600/90 px-5 py-2 text-xs font-semibold text-slate-950 shadow-[0_0_26px_rgba(245,158,11,0.35)] hover:from-amber-400 hover:to-amber-500 transition-all cursor-pointer disabled:opacity-60"
                >
                  {savingPerfume ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : savedStatus ? (
                    <BookmarkCheck className="h-3.5 w-3.5" />
                  ) : (
                    <Heart className="h-3.5 w-3.5" />
                  )}
                  {savedStatus
                    ? isEn ? "In my Wardrobe" : "Dans ma Garde-Robe"
                    : isEn ? "Add to Wardrobe" : "Ajouter à ma Garde-Robe"}
                </button>

                {savedStatus && (
                  <button
                    type="button"
                    disabled={savingPerfume}
                    onClick={handleRemovePerfume}
                    className="rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs text-slate-300 hover:border-rose-400/45 hover:text-rose-200 transition-colors cursor-pointer"
                  >
                    {isEn ? "Remove" : "Retirer"}
                  </button>
                )}

                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <Link
                    href={`/predicteur?tab=layering&base=${encodeURIComponent(perfume.perfume_id)}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/12 px-4 py-2 text-xs font-medium text-amber-100 hover:border-amber-300/60 hover:bg-amber-400/20 transition-colors"
                  >
                    <Layers className="h-3.5 w-3.5 text-amber-300" />
                    {isEn ? "Test in Layering" : "Tester en Layering"}
                  </Link>
                  <a
                    href="#dupes-orientaux"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-100 hover:border-amber-300/45 hover:text-amber-200 transition-colors"
                  >
                    <GitCompareArrows className="h-3.5 w-3.5 text-amber-300" />
                    {isEn ? "View Oriental Alternatives" : "Voir les Alternatives Orientales"}
                  </a>
                </div>
              </div>

              {saveMessage && (
                <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {saveMessage}
                </p>
              )}
            </div>
          </div>
        </GlassCard>

        {/* STORYTELLING & WEARING GUIDE ROW */}
        <PerfumeStorySection
          perfume={perfume}
          theme={theme}
          sommelierPortrait={sommelierPortrait}
          brandStory={brandStory}
          wearingGuide={wearingGuide}
          locale={locale}
        />

        {/* ACCORDS DOMINANTS + FRISE D'ÉVOLUTION OLFACTIVE */}
        <PerfumePyramidSection perfume={perfume} locale={locale} />

        {/* DUPE MATCH ORIENTAL — VERDICT COMPARATEUR */}
        <PerfumeDupesSection
          perfume={perfume}
          dupeData={dupeData}
          selectedConc={selectedConc}
          loadingDupes={loadingDupes}
          dupeError={dupeError}
          savedDupeIds={savedDupeIds}
          savingDupeId={savingDupeId}
          userFeedbackMap={userFeedbackMap}
          feedbackAggregatesMap={feedbackAggregatesMap}
          votingDupeId={votingDupeId}
          locale={locale}
          onFilterConc={handleFilterDupeConc}
          onToggleSaveDupe={handleToggleSaveDupe}
          onVoteDupe={handleVoteDupe}
        />

        {/* SUBLIMER EN LAYERING — TOP 3 PARTENAIRES ORIENTAUX */}
        <PerfumeLayeringSection
          perfume={perfume}
          layeringSuggestions={layeringSuggestions}
          locale={locale}
        />

        {/* CATBOOST v2 + TREESHAP EXPLAINABILITY */}
        {prediction && <ShapExplainabilityPanel prediction={prediction} />}
      </div>
    </div>
  );
}
