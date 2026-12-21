"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Crown,
  Filter,
  FlaskConical,
  GitCompareArrows,
  Globe,
  Heart,
  Layers,
  Loader2,
  Sparkles,
  Star,
  TrendingUp,
  Wind,
} from "lucide-react";
import type {
  ConcentrationType,
  DupeItem,
  DupeSearchResponse,
  PerformancePredictResponse,
  PerfumeDetail,
} from "@/lib/types";
import {
  CONCENTRATION_LABELS,
  GENDER_LABELS_FR,
  SEASON_LABELS_FR,
  getAccordColor,
  getOlfactoryTheme,
} from "@/lib/olfactory";
import {
  extractBrandStory,
  generateSommelierPortrait,
  getWearingGuide,
  translateAccordFr,
} from "@/lib/editorial";
import { getOrientalDupes } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { NoteCapsule } from "@/components/glass/NoteCapsule";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";
import { SeasonalityBars } from "@/components/glass/SeasonalityBars";
import { ShapExplainabilityPanel } from "@/components/glass/ShapExplainabilityPanel";

interface PerfumeDetailClientProps {
  perfume: PerfumeDetail;
  initialDupes: DupeSearchResponse | null;
  prediction: PerformancePredictResponse | null;
}

type CollectionStatus = "favorite" | "owned" | "wishlist" | "tested";

const COLLECTION_STATUS_OPTIONS: { value: CollectionStatus; label: string }[] = [
  { value: "favorite", label: "Coup de cœur" },
  { value: "owned", label: "Dans ma collection" },
  { value: "wishlist", label: "Envie / Wishlist" },
  { value: "tested", label: "Déjà testé" },
];

const DUPE_CONCENTRATION_PILLS: { value: ConcentrationType | "all"; label: string }[] = [
  { value: "all", label: "Toutes" },
  { value: "extrait", label: "Extrait" },
  { value: "edp", label: "Eau de Parfum" },
  { value: "edp_intense", label: "EDP Intense" },
  { value: "elixir", label: "Élixir" },
  { value: "parfum", label: "Parfum" },
  { value: "oil_attar", label: "Attar / Huile" },
];

function DeltaBadge({
  delta,
  label,
}: {
  delta: number | null;
  label: string;
}) {
  if (delta === null || Math.abs(delta) < 0.15) return null;
  const positive = delta > 0;
  return (
    <span
      className={`tabular-nums inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        positive
          ? "border border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
          : "border border-white/12 bg-white/[0.05] text-slate-300"
      }`}
    >
      {positive ? "+" : ""}
      {delta.toFixed(1)} {label}
    </span>
  );
}

export function PerfumeDetailClient({
  perfume,
  initialDupes,
  prediction,
}: PerfumeDetailClientProps) {
  const router = useRouter();
  const theme = getOlfactoryTheme(perfume.olfactory_family);
  const conc = CONCENTRATION_LABELS[perfume.concentration_type] ?? CONCENTRATION_LABELS.unknown;

  // Editorial Storytelling derived from real DuckDB fields
  const sommelierPortrait = useMemo(() => generateSommelierPortrait(perfume), [perfume]);
  const brandStory = useMemo(() => extractBrandStory(perfume.description), [perfume.description]);
  const wearingGuide = useMemo(() => getWearingGuide(perfume), [perfume]);

  const [expandStory, setExpandStory] = useState(false);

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

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function loadUserState() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active || !user) return;
      setUserId(user.id);

      const [perfumeRes, dupesRes] = await Promise.all([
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

  const maxAccordStrength = useMemo(() => {
    if (!perfume.accords.length) return 100;
    return Math.max(10, ...perfume.accords.map((a) => a.strength));
  }, [perfume.accords]);

  const displayedStory = useMemo(() => {
    if (!brandStory) return null;
    if (expandStory || brandStory.length <= 420) return brandStory;
    return `${brandStory.slice(0, 420).trim()}…`;
  }, [brandStory, expandStory]);

  const pyramidStages = useMemo(() => {
    return [
      {
        key: "top" as const,
        title: "L'Envolée — Notes de Tête",
        timing: "0 – 15 min",
        subtitle: "La première étincelle à la vaporisation, vive et immédiate.",
        accentClass: "text-sky-200 border-sky-400/40 bg-sky-400/15",
        dotColor: "#38BDF8",
        notes: perfume.pyramid.top,
      },
      {
        key: "middle" as const,
        title: "Le Cœur Battant — Notes de Cœur",
        timing: "15 min – 3h",
        subtitle: "La personnalité centrale qui déploie tout le caractère du parfum.",
        accentClass: "text-fuchsia-200 border-fuchsia-400/40 bg-fuchsia-400/15",
        dotColor: "#E879F9",
        notes: perfume.pyramid.middle,
      },
      {
        key: "base" as const,
        title: "L'Empreinte — Notes de Fond",
        timing: "3h – 12h+",
        subtitle: "Le sillage profond qui épouse la peau et laisse le souvenir.",
        accentClass: "text-amber-200 border-amber-400/45 bg-amber-400/15",
        dotColor: "#FBBF24",
        notes: perfume.pyramid.base,
      },
    ].filter((s) => s.notes.length > 0);
  }, [perfume.pyramid]);

  return (
    <div className="relative">
      <AmbientOrbs family={perfume.olfactory_family} />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-20 space-y-8">
        {/* Breadcrumb */}
        <nav aria-label="Fil d'Ariane" className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <Link
            href="/explorer"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1.5 text-slate-200 hover:border-amber-300/40 hover:text-amber-200 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Catalogue
          </Link>
          <span>/</span>
          <Link
            href={`/explorer?family=${perfume.olfactory_family}`}
            className="hover:text-amber-200 transition-colors"
          >
            {theme.labelFr}
          </Link>
          <span>/</span>
          <span className="text-slate-200 truncate max-w-[260px]">{perfume.name}</span>
        </nav>

        {/* HERO HAUTE PARFUMERIE — Editorial Storytelling × Neo-Glassmorphism */}
        <GlassCard padding="lg" className="relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Recessed Flacon Alcove with Shadow Overlay */}
            <div className="lg:col-span-4 glass-alcove flex flex-col items-center justify-center rounded-3xl p-7 relative overflow-hidden">
              <div className="w-full flex items-center justify-between gap-2 mb-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: theme.badgeBg,
                    border: `1px solid ${theme.badgeBorder}`,
                    color: theme.badgeText,
                  }}
                >
                  {theme.labelFr}
                </span>
                {perfume.is_oriental_house && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-500/20 px-2.5 py-1 text-[10px] font-semibold text-amber-100">
                    <Crown className="h-3 w-3" />
                    Maison Orientale
                  </span>
                )}
              </div>

              <div className="py-5">
                <BottleSilhouette
                  family={perfume.olfactory_family}
                  isOriental={perfume.is_oriental_house}
                  size="lg"
                />
              </div>

              <div className="text-center space-y-1">
                <p lang="ar" dir="rtl" className="font-arabic text-arabic-gold text-2xl">
                  {theme.arabicAccent}
                </p>
                <p className="text-[11px] tracking-wide text-slate-400">{theme.editorialTag}</p>
              </div>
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
                  {conc.label}
                </span>
                <span className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-xs text-slate-300">
                  {GENDER_LABELS_FR[perfume.gender] || perfume.gender}
                </span>
                {perfume.year && (
                  <span className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-xs text-slate-300">
                    Création {perfume.year}
                  </span>
                )}
                <span className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-xs text-amber-200/90">
                  {wearingGuide.presenceLabel}
                </span>
                {perfume.pricing &&
                  perfume.pricing.price_per_100ml_eur !== null &&
                  perfume.pricing.confidence !== "none" && (
                    <span className="tabular-nums rounded-full border border-amber-300/35 bg-amber-500/12 px-3 py-1 text-xs font-medium text-amber-100">
                      Prix indicatif : ~{Math.round(perfume.pricing.price_per_100ml_eur)} € / 100 ml
                    </span>
                  )}
              </div>

              <div>
                <Link
                  href={`/explorer?brand=${encodeURIComponent(perfume.brand)}`}
                  className="text-xs font-semibold uppercase tracking-[0.26em] text-amber-300/90 hover:text-amber-200 transition-colors"
                >
                  {perfume.brand}
                </Link>
                <h1 className="font-display mt-1 text-4xl sm:text-5xl font-medium tracking-[0.01em] leading-[1.06] text-white">
                  {perfume.name}
                </h1>
                {perfume.perfumers && (
                  <p className="mt-2 text-xs text-slate-400">
                    Parfumeur(s) : <span className="text-slate-200">{perfume.perfumers}</span>
                    {perfume.collection ? ` • Collection ${perfume.collection}` : ""}
                  </p>
                )}
              </div>

              {/* Sommelier Portrait — Emotional, Sales-Grade Olfactory Pitch */}
              <blockquote className="border-l-2 border-amber-400/55 pl-4 py-1">
                <p className="font-display italic text-xl sm:text-[22px] leading-relaxed text-slate-100/95">
                  « {sommelierPortrait} »
                </p>
              </blockquote>

              {/* Community Metrics Strip */}
              <div className="tabular-nums grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="glass-capsule rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Star className="h-3.5 w-3.5 text-amber-300" />
                    Note Communauté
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
                    {perfume.community.rating_votes.toLocaleString("fr-FR")} votes
                  </p>
                </div>

                <div className="glass-capsule rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-amber-300" />
                    Tenue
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
                    {perfume.community.longevity_votes.toLocaleString("fr-FR")} avis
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
                    {perfume.community.sillage_votes.toLocaleString("fr-FR")} avis
                  </p>
                </div>

                <div className="glass-capsule rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Award className="h-3.5 w-3.5 text-emerald-300" />
                    Qualité / Prix
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-2xl font-semibold text-white">
                      {wearingGuide.valueScore ? wearingGuide.valueScore.toFixed(2) : "—"}
                    </span>
                    <span className="text-[11px] text-slate-400">/ 5</span>
                  </div>
                  <p className="text-[10px] text-slate-400 truncate">
                    {wearingGuide.valueLabel || "Non évalué"}
                  </p>
                </div>
              </div>

              {/* Garde-Robe Action Bar */}
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
                <label htmlFor="wardrobe-status" className="sr-only">
                  Statut dans la Garde-Robe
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
                  {COLLECTION_STATUS_OPTIONS.map((opt) => (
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
                  {savedStatus ? "Dans ma Garde-Robe" : "Ajouter à ma Garde-Robe"}
                </button>

                {savedStatus && (
                  <button
                    type="button"
                    disabled={savingPerfume}
                    onClick={handleRemovePerfume}
                    className="rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs text-slate-300 hover:border-rose-400/45 hover:text-rose-200 transition-colors cursor-pointer"
                  >
                    Retirer
                  </button>
                )}

                <div className="w-full sm:w-auto sm:ml-auto flex flex-wrap items-center gap-2">
                  <Link
                    href={`/predicteur?tab=layering&base=${encodeURIComponent(perfume.perfume_id)}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/12 px-4 py-2 text-xs font-medium text-amber-100 hover:border-amber-300/60 hover:bg-amber-400/20 transition-colors"
                  >
                    <Layers className="h-3.5 w-3.5 text-amber-300" />
                    Tester en Layering
                  </Link>
                  <a
                    href="#dupes-orientaux"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-100 hover:border-amber-300/45 hover:text-amber-200 transition-colors"
                  >
                    <GitCompareArrows className="h-3.5 w-3.5 text-amber-300" />
                    Comparer les Dupes Orientaux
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* L'Histoire de la Maison (Extracted Brand Storytelling) */}
          <GlassCard padding="lg" className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
                  <BookOpen className="h-3.5 w-3.5" />
                  Récit Éditorial
                </span>
                <h2 className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
                  {displayedStory ? "L'Histoire de la Maison" : "L'Esprit de la Fragrance"}
                </h2>
              </div>
              {displayedStory && (
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-slate-400">
                  Texte officiel (VO)
                </span>
              )}
            </div>

            {displayedStory ? (
              <div className="space-y-3 text-sm leading-relaxed text-slate-300">
                <p>{displayedStory}</p>
                {brandStory && brandStory.length > 420 && (
                  <button
                    type="button"
                    onClick={() => setExpandStory((v) => !v)}
                    className="text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
                  >
                    {expandStory ? "Réduire le récit" : "Lire l'histoire complète →"}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3 text-sm leading-relaxed text-slate-300">
                <p>{sommelierPortrait}</p>
                <p className="text-xs text-slate-400">
                  Famille <span className="text-slate-200">{theme.labelFr}</span> — {theme.description}
                </p>
              </div>
            )}

            {perfume.house_metadata && (
              <div className="pt-4 border-t border-white/10 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-0.5 font-medium text-amber-200">
                    <Globe className="h-3 w-3" />
                    Maison {perfume.house_metadata.house_name}
                  </span>
                  {perfume.house_metadata.country && (
                    <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-slate-300">
                      {perfume.house_metadata.country}
                    </span>
                  )}
                  {perfume.house_metadata.founded_year && (
                    <span className="tabular-nums rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-slate-300">
                      Fondée en {perfume.house_metadata.founded_year}
                    </span>
                  )}
                  {perfume.house_metadata.house_type && (
                    <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 capitalize text-slate-300">
                      {perfume.house_metadata.house_type}
                    </span>
                  )}
                </div>
                {perfume.house_metadata.portrait && (
                  <p className="text-xs leading-relaxed text-slate-300">
                    {perfume.house_metadata.portrait}
                  </p>
                )}
              </div>
            )}
          </GlassCard>

          {/* Quand & Comment le Porter */}
          <GlassCard padding="lg" className="lg:col-span-5 space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
                <Compass className="h-3.5 w-3.5" />
                Guide de Port
              </span>
              <h2 className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
                {wearingGuide.occasionTitle}
              </h2>
              <p className="mt-1 text-xs text-slate-300">{wearingGuide.occasionSubtitle}</p>
            </div>

            <SeasonalityBars
              winterPct={wearingGuide.winterPct}
              springPct={wearingGuide.springPct}
              summerPct={wearingGuide.summerPct}
              autumnPct={wearingGuide.autumnPct}
              dayPct={wearingGuide.dayPct}
              nightPct={wearingGuide.nightPct}
            />
          </GlassCard>
        </div>

        {/* ACCORDS DOMINANTS + FRISE D'EVOLUTION OLFACTIVE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Accords Dominants */}
          <GlassCard padding="lg" className="lg:col-span-4 space-y-5">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
                Empreinte Sensorielle
              </span>
              <h2 className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
                Accords Dominants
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
                          {translateAccordFr(accord.name)}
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
                  Architecture &amp; Temps sur Peau
                </span>
                <h2 className="font-display mt-1 text-2xl sm:text-3xl font-medium text-white">
                  Évolution de la Pyramide Olfactive
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                {perfume.pyramid.has_tiered_notes
                  ? "Chronologie sensorielle • Tête → Cœur → Fond"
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
                        <h3 className="font-display text-xl font-medium text-white">
                          {stage.title}
                        </h3>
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
                    Signature Moléculaire (PubChem NIH) — {perfume.note_molecules.length} molécules clés
                  </span>
                </summary>
                <div className="mt-4 space-y-3 border-t border-white/10 pt-3">
                  <p className="text-xs text-slate-300">
                    Propriétés physico-chimiques de référence issues de PubChem (NIH) expliquant la volatilité et la tenue sur peau de cette composition.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 tabular-nums">
                    {perfume.note_molecules.map((mol) => (
                      <div
                        key={mol.canonical_id}
                        className="rounded-xl border border-white/10 bg-white/[0.03] p-3 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-amber-200">
                            {mol.label_fr}
                          </span>
                          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-300">
                            {mol.molecular_formula || "—"}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-white truncate">
                          {mol.molecule_name}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                          {mol.molecular_weight != null && (
                            <span>{mol.molecular_weight.toFixed(1)} g/mol</span>
                          )}
                          {mol.xlogp != null && <span>XLogP {mol.xlogp.toFixed(1)}</span>}
                          <span>Volatilité {Math.round(mol.volatility_score * 100)}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </details>
            )}
          </GlassCard>
        </div>

        {/* DUPE MATCH ORIENTAL — VERDICT COMPARATEUR */}
        <GlassCard padding="lg" className="space-y-6" id="dupes-orientaux">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">
                <GitCompareArrows className="h-3.5 w-3.5" />
                Comparateur Oriental • Alternatives &amp; Dupes
              </span>
              <h2 className="font-display mt-1 text-3xl sm:text-4xl font-medium text-white">
                Alternatives &amp; Dupes Orientaux
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                Les créations orientales les plus proches en ADN olfactif, avec écart de tenue et de sillage face à{" "}
                <span className="text-white font-medium">{perfume.name}</span>. Filtrez par concentration pour viser un Extrait ou une Eau de Parfum.
              </p>
            </div>
            {dupeData && (
              <span className="tabular-nums self-start lg:self-auto rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1 text-[11px] text-slate-300">
                {dupeData.total_candidates_scanned.toLocaleString("fr-FR")} créations orientales comparées
              </span>
            )}
          </div>

          {/* Concentration Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 border-y border-white/10 py-3.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 mr-1">
              <Filter className="h-3.5 w-3.5 text-amber-300" />
              Concentration :
            </span>
            {DUPE_CONCENTRATION_PILLS.map((pill) => {
              const active = selectedConc === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => handleFilterDupeConc(pill.value)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "border border-amber-300/50 bg-amber-400/20 text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.2)]"
                      : "border border-white/12 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          {/* Results */}
          {loadingDupes ? (
            <div className="flex items-center justify-center gap-3 py-12 text-sm text-slate-300">
              <Loader2 className="h-5 w-5 animate-spin text-amber-300" />
              Recherche des meilleures correspondances orientales…
            </div>
          ) : dupeError ? (
            <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-200">
              {dupeError}
            </div>
          ) : dupeData && dupeData.dupes.length > 0 ? (
            <div className="space-y-6">
              {/* CHAMPION ORIENTAL #1 — QUANTIFIED SPOTLIGHT */}
              {(() => {
                const champion = dupeData.dupes[0];
                const champTheme = getOlfactoryTheme(champion.olfactory_family);
                const champConc =
                  CONCENTRATION_LABELS[champion.concentration_type] ?? CONCENTRATION_LABELS.unknown;
                const champPct = Math.round(champion.similarity_score * 100);
                const isChampSaved = savedDupeIds.has(champion.perfume_id);
                const isChampBusy = savingDupeId === champion.perfume_id;
                const champLonDelta =
                  champion.longevity_score !== null && perfume.community.longevity_score !== null
                    ? champion.longevity_score - perfume.community.longevity_score
                    : null;
                const champSilDelta =
                  champion.sillage_score !== null && perfume.community.sillage_score !== null
                    ? champion.sillage_score - perfume.community.sillage_score
                    : null;

                return (
                  <div className="relative overflow-hidden rounded-3xl border border-amber-300/45 bg-gradient-to-br from-amber-500/[0.14] via-[#0e1220]/80 to-[#090c16]/90 p-5 sm:p-7 shadow-[inset_0_1px_0_rgba(255,244,194,0.35),0_24px_64px_-20px_rgba(0,0,0,0.9),0_0_50px_-18px_rgba(245,158,11,0.35)]">
                    {/* Top Champion Ribbon */}
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                      <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/55 bg-gradient-to-r from-amber-400/25 to-amber-600/20 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-100">
                        <Crown className="h-3.5 w-3.5 text-amber-300" />
                        Champion Oriental Prédit • N°1
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {champion.concentration_type !== "unknown" && (
                          <span className="rounded-full border border-amber-300/40 bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
                            {champConc.label}
                          </span>
                        )}
                        {champion.curated_grade === "exact_clone" && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
                            <Award className="h-3.5 w-3.5" />
                            Clone de référence
                          </span>
                        )}
                        {champion.curated_grade === "close_twist" && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/12 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                            <Sparkles className="h-3.5 w-3.5" />
                            Proche interprétation
                          </span>
                        )}
                        {champion.pricing_comparison &&
                          champion.pricing_comparison.estimated_savings_eur !== null &&
                          champion.pricing_comparison.estimated_savings_eur > 5 && (
                            <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                              Économie estimée : ~{Math.round(champion.pricing_comparison.estimated_savings_eur)} €
                              {champion.pricing_comparison.price_ratio &&
                              champion.pricing_comparison.price_ratio >= 1.2
                                ? ` (${champion.pricing_comparison.price_ratio.toFixed(1).replace(".", ",")}× moins cher)`
                                : ""}
                            </span>
                          )}
                        {!champion.pricing_comparison &&
                          champion.price_per_100ml_eur !== null &&
                          champion.price_per_100ml_eur !== undefined && (
                            <span className="tabular-nums rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                              ~{Math.round(champion.price_per_100ml_eur)} € / 100 ml
                            </span>
                          )}
                        {champion.community_validated && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Validé communauté ({champion.community_up_votes} avis
                            {champion.community_approval_ratio
                              ? ` • ${Math.round(champion.community_approval_ratio * 100)}%`
                              : ""}
                            )
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                      {/* Bottle + Big Match Ring */}
                      <div className="lg:col-span-4 flex items-center justify-center gap-5 glass-alcove rounded-2xl p-5">
                        <Link href={`/parfum/${champion.perfume_id}`} className="shrink-0">
                          <BottleSilhouette
                            family={champion.olfactory_family}
                            isOriental={true}
                            size="md"
                          />
                        </Link>
                        <div className="flex flex-col items-center gap-2">
                          <DupeMatchRing similarityScore={champion.similarity_score} size={86} />
                          <span className="text-[11px] font-medium text-amber-200 text-center">
                            Ressemblance globale
                          </span>
                        </div>
                      </div>

                      {/* Identity + Quantified Proof Grid */}
                      <div className="lg:col-span-8 space-y-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-300/90">
                            {champion.brand}
                          </p>
                          <Link
                            href={`/parfum/${champion.perfume_id}`}
                            className="font-display block mt-0.5 text-3xl sm:text-4xl font-medium text-white hover:text-amber-100 transition-colors"
                          >
                            {champion.name}
                          </Link>
                          <p className="mt-2 text-sm leading-relaxed text-slate-200">
                            <strong className="text-amber-200">{champion.name}</strong> se rapproche à{" "}
                            <strong className="text-white tabular-nums">{champPct} %</strong> du
                            profil olfactif de{" "}
                            <strong className="text-white">{perfume.name}</strong>, avec{" "}
                            <strong className="text-white tabular-nums">
                              {champion.shared_notes.length} note
                              {champion.shared_notes.length > 1 ? "s" : ""}
                            </strong>{" "}
                            et{" "}
                            <strong className="text-white tabular-nums">
                              {champion.shared_accords.length} accord
                              {champion.shared_accords.length > 1 ? "s" : ""}
                            </strong>{" "}
                            en commun.
                          </p>
                        </div>

                        {/* 3 Quantified Proof Tiles */}
                        <div className="tabular-nums grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="glass-capsule rounded-2xl p-3.5">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400">
                              Score Profil Olfactif
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-emerald-300">
                              {champPct} %
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {champTheme.labelFr} • N°1 sur{" "}
                              {dupeData.total_candidates_scanned.toLocaleString("fr-FR")}
                            </p>
                          </div>

                          <div className="glass-capsule rounded-2xl p-3.5">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400">
                              Recette Partagée
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-amber-200">
                              {champion.shared_notes.length}{" "}
                              <span className="text-xs font-normal text-slate-300">notes</span>
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {champion.shared_accords.length > 0
                                ? champion.shared_accords
                                    .slice(0, 3)
                                    .map((a) => translateAccordFr(a))
                                    .join(" • ")
                                : "Accords harmonisés"}
                            </p>
                          </div>

                          <div className="glass-capsule rounded-2xl p-3.5">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400">
                              Tenue &amp; Sillage
                            </p>
                            <div className="mt-1 flex items-center gap-3 text-sm font-semibold text-white">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5 text-amber-300" />
                                {champion.longevity_score
                                  ? `${champion.longevity_score.toFixed(1)}/5`
                                  : "—"}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Wind className="h-3.5 w-3.5 text-sky-300" />
                                {champion.sillage_score
                                  ? `${champion.sillage_score.toFixed(1)}/4`
                                  : "—"}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              <DeltaBadge delta={champLonDelta} label="Tenue" />
                              <DeltaBadge delta={champSilDelta} label="Sillage" />
                              {Math.abs(champLonDelta ?? 0) < 0.15 &&
                                Math.abs(champSilDelta ?? 0) < 0.15 && (
                                  <span className="text-[11px] text-slate-400">
                                    Performance équivalente
                                  </span>
                                )}
                            </div>
                          </div>
                        </div>

                        {/* Shared Notes Chips */}
                        {champion.shared_notes.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] uppercase tracking-wider text-amber-200/80 mr-1">
                              Ingrédients en commun :
                            </span>
                            {champion.shared_notes.slice(0, 8).map((noteName) => (
                              <span
                                key={noteName}
                                className="rounded-full border border-amber-300/25 bg-amber-400/10 px-2.5 py-0.5 text-[11px] text-amber-100"
                              >
                                {noteName}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Champion Actions */}
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <Link
                            href={`/parfum/${champion.perfume_id}`}
                            className="inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-400 to-amber-600 px-5 py-2 text-xs font-semibold text-slate-950 shadow-[0_0_24px_rgba(245,158,11,0.35)] hover:from-amber-300 hover:to-amber-500 transition-all"
                          >
                            Découvrir le Champion N°1 →
                          </Link>
                          <button
                            type="button"
                            disabled={isChampBusy}
                            onClick={() => handleToggleSaveDupe(champion)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                              isChampSaved
                                ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                                : "border border-white/18 bg-white/[0.06] text-slate-100 hover:border-amber-300/45 hover:text-amber-100"
                            }`}
                          >
                            {isChampBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : isChampSaved ? (
                              <BookmarkCheck className="h-3.5 w-3.5" />
                            ) : (
                              <Bookmark className="h-3.5 w-3.5" />
                            )}
                            {isChampSaved ? "Duel sauvegardé" : "Sauvegarder ce duel"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* OTHER RANKED ALTERNATIVES (#2 to #N) */}
              {dupeData.dupes.length > 1 && (
                <div className="space-y-3">
                  <h3 className="font-display text-2xl font-medium text-white">
                    Autres alternatives orientales classées (#2 à #{dupeData.dupes.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {dupeData.dupes.slice(1).map((dupe, idx) => {
                      const rank = idx + 2;
                      const dupeTheme = getOlfactoryTheme(dupe.olfactory_family);
                      const dupeConc =
                        CONCENTRATION_LABELS[dupe.concentration_type] ?? CONCENTRATION_LABELS.unknown;
                      const isSaved = savedDupeIds.has(dupe.perfume_id);
                      const isBusy = savingDupeId === dupe.perfume_id;

                      const lonDelta =
                        dupe.longevity_score !== null && perfume.community.longevity_score !== null
                          ? dupe.longevity_score - perfume.community.longevity_score
                          : null;
                      const silDelta =
                        dupe.sillage_score !== null && perfume.community.sillage_score !== null
                          ? dupe.sillage_score - perfume.community.sillage_score
                          : null;

                      return (
                        <div
                          key={dupe.perfume_id}
                          className="glass-capsule glass-panel-hover rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
                        >
                          <div className="flex items-start gap-3.5">
                            <Link
                              href={`/parfum/${dupe.perfume_id}`}
                              className="glass-alcove flex h-24 w-20 shrink-0 items-center justify-center rounded-2xl p-1.5"
                            >
                              <BottleSilhouette
                                family={dupe.olfactory_family}
                                isOriental={true}
                                size="sm"
                              />
                            </Link>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="tabular-nums rounded-full border border-white/20 bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold text-white">
                                  #{rank}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    dupeConc.highlight
                                      ? "border border-amber-300/40 bg-amber-400/20 text-amber-100"
                                      : "border border-white/12 bg-white/[0.06] text-slate-300"
                                  }`}
                                >
                                  {dupeConc.short}
                                </span>
                                <span
                                  className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                                  style={{
                                    backgroundColor: dupeTheme.badgeBg,
                                    border: `1px solid ${dupeTheme.badgeBorder}`,
                                    color: dupeTheme.badgeText,
                                  }}
                                >
                                  {dupeTheme.labelFr}
                                </span>
                                {dupe.curated_grade === "exact_clone" && (
                                  <span className="rounded-full border border-amber-300/45 bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-100">
                                    Clone de référence
                                  </span>
                                )}
                                {dupe.pricing_comparison &&
                                  dupe.pricing_comparison.estimated_savings_eur !== null &&
                                  dupe.pricing_comparison.estimated_savings_eur > 5 && (
                                    <span className="tabular-nums rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                                      ~{Math.round(dupe.pricing_comparison.estimated_savings_eur)} € d&apos;économie
                                    </span>
                                  )}
                                {!dupe.pricing_comparison &&
                                  dupe.price_per_100ml_eur !== null &&
                                  dupe.price_per_100ml_eur !== undefined && (
                                    <span className="tabular-nums rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-slate-200">
                                      ~{Math.round(dupe.price_per_100ml_eur)} € / 100 ml
                                    </span>
                                  )}
                                {dupe.community_validated && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                                    <CheckCircle2 className="h-3 w-3" />
                                    Validé ({dupe.community_up_votes})
                                  </span>
                                )}
                              </div>

                              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300/85 truncate">
                                {dupe.brand}
                              </p>
                              <Link
                                href={`/parfum/${dupe.perfume_id}`}
                                className="font-display block text-[22px] font-medium leading-tight text-white hover:text-amber-200 transition-colors truncate"
                              >
                                {dupe.name}
                              </Link>

                              <div className="tabular-nums flex flex-wrap items-center gap-3 text-[11px] text-slate-300 pt-0.5">
                                {dupe.rating_score && (
                                  <span className="inline-flex items-center gap-1">
                                    <Star className="h-3 w-3 text-amber-300" />
                                    {dupe.rating_score.toFixed(1)}
                                  </span>
                                )}
                                {dupe.longevity_score && (
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3 text-amber-300" />
                                    {dupe.longevity_score.toFixed(1)}/5
                                  </span>
                                )}
                                {dupe.sillage_score && (
                                  <span className="inline-flex items-center gap-1">
                                    <Wind className="h-3 w-3 text-sky-300" />
                                    {dupe.sillage_score.toFixed(1)}/4
                                  </span>
                                )}
                              </div>
                            </div>

                            <DupeMatchRing similarityScore={dupe.similarity_score} size={62} />
                          </div>

                          {/* Verdict Deltas vs Reference */}
                          {(lonDelta !== null || silDelta !== null) &&
                            (Math.abs(lonDelta ?? 0) >= 0.15 || Math.abs(silDelta ?? 0) >= 0.15) && (
                              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2">
                                <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-400">
                                  <TrendingUp className="h-3 w-3 text-amber-300" />
                                  vs {perfume.name} :
                                </span>
                                <DeltaBadge delta={lonDelta} label="Tenue" />
                                <DeltaBadge delta={silDelta} label="Sillage" />
                              </div>
                            )}

                          {/* Shared Notes */}
                          {dupe.shared_notes.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1">
                                ADN commun :
                              </span>
                              {dupe.shared_notes.slice(0, 6).map((noteName) => (
                                <span
                                  key={noteName}
                                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-slate-200"
                                >
                                  {noteName}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Actions */}
                          <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                            <Link
                              href={`/parfum/${dupe.perfume_id}`}
                              className="text-xs font-medium text-amber-200 hover:text-amber-100 transition-colors"
                            >
                              Explorer la fiche →
                            </Link>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleSaveDupe(dupe)}
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                isSaved
                                  ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                                  : "border border-white/15 bg-white/[0.05] text-slate-200 hover:border-amber-300/40 hover:text-amber-200"
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : isSaved ? (
                                <BookmarkCheck className="h-3.5 w-3.5" />
                              ) : (
                                <Bookmark className="h-3.5 w-3.5" />
                              )}
                              {isSaved ? "Comparaison sauvée" : "Sauvegarder ce dupe"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center space-y-2">
              <Sparkles className="h-6 w-6 text-amber-300 mx-auto" />
              <p className="text-sm font-medium text-white">
                Aucun dupe oriental trouvé pour ce filtre de concentration.
              </p>
              <p className="text-xs text-slate-400">
                Essayez de sélectionner « Toutes » pour afficher l&apos;ensemble des alternatives orientales.
              </p>
              {selectedConc !== "all" && (
                <button
                  type="button"
                  onClick={() => handleFilterDupeConc("all")}
                  className="mt-2 rounded-full border border-amber-300/40 bg-amber-400/15 px-4 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-400/25 cursor-pointer"
                >
                  Réinitialiser le filtre
                </button>
              )}
            </div>
          )}
        </GlassCard>

        {/* CATBOOST v2 + TREESHAP EXPLAINABILITY */}
        {prediction && <ShapExplainabilityPanel prediction={prediction} />}
      </div>
    </div>
  );
}
