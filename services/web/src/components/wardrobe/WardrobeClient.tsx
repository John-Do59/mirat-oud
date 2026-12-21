"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Download,
  FlaskConical,
  GitCompareArrows,
  Heart,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  User,
} from "lucide-react";
import type {
  OlfactoryFamily,
  SavedDupeRow,
  SavedPerfumeRow,
  SavedPredictionRow,
  UserProfile,
} from "@/lib/types";
import {
  CONCENTRATION_LABELS,
  GENDER_LABELS_FR,
  OLFACTORY_FAMILY_LIST,
  SEASON_LABELS_FR,
  getOlfactoryTheme,
} from "@/lib/olfactory";
import { createClient } from "@/lib/supabase/client";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";
import { BottleSilhouette } from "@/components/glass/BottleSilhouette";
import { DupeMatchRing } from "@/components/glass/DupeMatchRing";

interface WardrobeClientProps {
  userEmail: string;
  userId: string;
  initialTab?: "collection" | "dupes" | "predictions" | "profile";
  initialProfile: UserProfile | null;
  initialPerfumes: SavedPerfumeRow[];
  initialDupes: SavedDupeRow[];
  initialPredictions: SavedPredictionRow[];
}

const STATUS_LABELS: Record<SavedPerfumeRow["collection_status"], string> = {
  favorite: "Coup de cœur",
  owned: "Possédé",
  wishlist: "Wishlist",
  tested: "Testé",
};

export function WardrobeClient({
  userEmail,
  userId,
  initialTab = "collection",
  initialProfile,
  initialPerfumes,
  initialDupes,
  initialPredictions,
}: WardrobeClientProps) {
  const router = useRouter();

  const [tab, setTab] = useState<"collection" | "dupes" | "predictions" | "profile">(initialTab);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Keep active tab synced when navigating via URL query (e.g. clicking email -> /garde-robe?tab=profile)
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  function handleSelectTab(nextTab: "collection" | "dupes" | "predictions" | "profile") {
    setTab(nextTab);
    router.replace(nextTab === "collection" ? "/garde-robe" : `/garde-robe?tab=${nextTab}`, {
      scroll: false,
    });
  }

  const [perfumes, setPerfumes] = useState<SavedPerfumeRow[]>(initialPerfumes);
  const [dupes, setDupes] = useState<SavedDupeRow[]>(initialDupes);
  const [predictions, setPredictions] = useState<SavedPredictionRow[]>(initialPredictions);

  // Profile form state
  const [displayName, setDisplayName] = useState(initialProfile?.display_name ?? "");
  const [username, setUsername] = useState(initialProfile?.username ?? "");
  const [favoriteFamily, setFavoriteFamily] = useState<OlfactoryFamily>(
    initialProfile?.favorite_family ?? "amber_oriental"
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  // RGPD self-service state (Art. 15/20 Export & Art. 17 Erasure)
  const [exportingData, setExportingData] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [rgpdError, setRgpdError] = useState<string | null>(null);

  const theme = getOlfactoryTheme(favoriteFamily);

  const filteredPerfumes = useMemo(() => {
    if (statusFilter === "all") return perfumes;
    return perfumes.filter((p) => p.collection_status === statusFilter);
  }, [perfumes, statusFilter]);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  async function handleUpdatePerfumeStatus(
    rowId: number,
    collection_status: SavedPerfumeRow["collection_status"]
  ) {
    const supabase = createClient();
    const { error } = await supabase
      .from("saved_perfumes")
      .update({ collection_status })
      .eq("id", rowId)
      .eq("user_id", userId);
    if (!error) {
      setPerfumes((prev) =>
        prev.map((row) => (row.id === rowId ? { ...row, collection_status } : row))
      );
    }
  }

  async function handleRatePerfume(rowId: number, personal_rating: number) {
    const supabase = createClient();
    const { error } = await supabase
      .from("saved_perfumes")
      .update({ personal_rating })
      .eq("id", rowId)
      .eq("user_id", userId);
    if (!error) {
      setPerfumes((prev) =>
        prev.map((row) => (row.id === rowId ? { ...row, personal_rating } : row))
      );
    }
  }

  async function handleDeletePerfume(rowId: number) {
    const supabase = createClient();
    const { error } = await supabase
      .from("saved_perfumes")
      .delete()
      .eq("id", rowId)
      .eq("user_id", userId);
    if (!error) {
      setPerfumes((prev) => prev.filter((r) => r.id !== rowId));
    }
  }

  async function handleDeleteDupe(rowId: number) {
    const supabase = createClient();
    const { error } = await supabase
      .from("saved_dupes")
      .delete()
      .eq("id", rowId)
      .eq("user_id", userId);
    if (!error) {
      setDupes((prev) => prev.filter((r) => r.id !== rowId));
    }
  }

  async function handleDeletePrediction(rowId: number) {
    const supabase = createClient();
    const { error } = await supabase
      .from("saved_predictions")
      .delete()
      .eq("id", rowId)
      .eq("user_id", userId);
    if (!error) {
      setPredictions((prev) => prev.filter((r) => r.id !== rowId));
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback(null);

    const supabase = createClient();
    const { error } = await supabase.from("profiles").upsert({
      id: userId,
      display_name: displayName.trim() || null,
      username: username.trim() || null,
      favorite_family: favoriteFamily,
    });
    setSavingProfile(false);
    if (error) {
      setProfileFeedback("Impossible de mettre à jour le profil (vérifiez l'unicité du pseudo).");
    } else {
      setProfileFeedback("Profil olfactif mis à jour.");
    }
  }

  async function handleExportMyData() {
    setExportingData(true);
    setRgpdError(null);
    try {
      const supabase = createClient();
      const [profileRes, perfumesRes, dupesRes, predictionsRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.from("saved_perfumes").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
        supabase.from("saved_dupes").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
        supabase.from("saved_predictions").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      ]);

      const exportBundle = {
        exported_at_utc: new Date().toISOString(),
        service: "Mir'at Oud — Mory AI Labs",
        rgpd_article: "Articles 15 & 20 (Droit d'accès et portabilité)",
        account: { user_id: userId, email: userEmail },
        profile: profileRes.data ?? null,
        saved_perfumes: perfumesRes.data ?? [],
        saved_dupes: dupesRes.data ?? [],
        saved_predictions: predictionsRes.data ?? [],
      };

      const blob = new Blob([JSON.stringify(exportBundle, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mirat-oud-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setRgpdError("Impossible d'exporter vos données pour le moment.");
    } finally {
      setExportingData(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmText.trim().toUpperCase() !== "SUPPRIMER") return;
    setDeletingAccount(true);
    setRgpdError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("delete_my_account");
      if (error) {
        setRgpdError("Erreur lors de la suppression du compte : " + error.message);
        setDeletingAccount(false);
        return;
      }
      await supabase.auth.signOut();
      router.push("/");
      router.refresh();
    } catch {
      setRgpdError("Erreur inattendue lors de la suppression du compte.");
      setDeletingAccount(false);
    }
  }

  return (
    <div className="relative">
      <AmbientOrbs family={favoriteFamily} />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-20 space-y-8">
        {/* Header Neo-Visual Coffret / Boutique Vitrine Banner */}
        <div className="neo-visual-card group relative min-h-[280px] sm:min-h-[360px] lg:min-h-[440px] px-6 sm:px-9 py-7 sm:py-9 flex flex-col md:flex-row md:items-end justify-between gap-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/boutique-5-elixirs-dark.webp"
            alt="Étale complète des 5 élixirs Mir'at Oud"
            className="theme-dark-only absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.03]"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/boutique-gallery-light.webp"
            alt="Galerie-vitrine haussmannienne Mir'at Oud — Collection complète des parfums"
            className="theme-light-only absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#050406]/92 via-[#050406]/50 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050406]/65 via-transparent to-transparent"
          />

          <div className="relative z-10 space-y-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold backdrop-blur-xl"
              style={{
                backgroundColor: theme.badgeBg,
                border: `1px solid ${theme.badgeBorder}`,
                color: theme.badgeText,
              }}
            >
              <Sparkles className="h-3 w-3" />
              Signature : {theme.labelFr}
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-medium text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
              Garde-Robe de{" "}
              <span className="text-gold-gradient">
                {displayName.trim() || userEmail.split("@")[0]}
              </span>
            </h1>
            <p className="text-xs text-slate-300">{userEmail}</p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-3">
            <div className="glass-capsule rounded-2xl px-4 py-2.5 text-center">
              <p className="text-xl font-bold text-white">{perfumes.length}</p>
              <p className="text-[11px] text-slate-300">Parfums</p>
            </div>
            <div className="glass-capsule rounded-2xl px-4 py-2.5 text-center">
              <p className="text-xl font-bold text-amber-200">{dupes.length}</p>
              <p className="text-[11px] text-slate-300">Dupes sauvés</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#090c14]/65 px-4 py-2 text-center backdrop-blur-xl">
              <p className="font-mono text-lg font-bold text-amber-200">{predictions.length}</p>
              <p className="text-[11px] text-slate-300">Prédictions IA</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#090c14]/70 px-4 py-2.5 text-xs font-medium text-slate-100 backdrop-blur-xl hover:border-rose-400/45 hover:text-rose-200 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Déconnexion
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "collection", label: `Ma Collection (${perfumes.length})`, icon: Heart },
              { id: "dupes", label: `Mes Dupes Comparés (${dupes.length})`, icon: GitCompareArrows },
              { id: "predictions", label: `Mes Prédictions IA (${predictions.length})`, icon: FlaskConical },
              { id: "profile", label: "Mon Profil & RGPD", icon: User },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "border border-amber-300/50 bg-amber-400/20 text-amber-100"
                    : "border border-white/12 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: COLLECTION */}
        {tab === "collection" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "favorite", "owned", "wishlist", "tested"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    statusFilter === st
                      ? "border border-amber-300/45 bg-amber-400/20 text-amber-100"
                      : "border border-white/12 bg-white/[0.04] text-slate-300 hover:text-white"
                  }`}
                >
                  {st === "all" ? "Tous" : STATUS_LABELS[st]}
                </button>
              ))}
            </div>

            {filteredPerfumes.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredPerfumes.map((row) => {
                  const pTheme = getOlfactoryTheme(row.olfactory_family);
                  return (
                    <GlassCard key={row.id} padding="md" hoverable className="flex flex-col justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <Link href={`/parfum/${row.perfume_id}`} className="shrink-0">
                          <BottleSilhouette family={row.olfactory_family} size="sm" />
                        </Link>
                        <div className="min-w-0 flex-1 space-y-1">
                          <span
                            className="inline-block rounded-full px-2 py-0.5 text-[10px] font-medium"
                            style={{
                              backgroundColor: pTheme.badgeBg,
                              border: `1px solid ${pTheme.badgeBorder}`,
                              color: pTheme.badgeText,
                            }}
                          >
                            {pTheme.labelFr}
                          </span>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300/85 truncate">
                            {row.brand_name}
                          </p>
                          <Link
                            href={`/parfum/${row.perfume_id}`}
                            className="block text-base font-semibold text-white hover:text-amber-200 transition-colors truncate"
                          >
                            {row.perfume_name}
                          </Link>

                          {/* Personal 1-5 Star Rating */}
                          <div className="flex items-center gap-1 pt-1" aria-label="Ma note personnelle">
                            {[1, 2, 3, 4, 5].map((star) => {
                              const filled = (row.personal_rating ?? 0) >= star;
                              return (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => handleRatePerfume(row.id, star)}
                                  aria-label={`Noter ${star} sur 5`}
                                  className="cursor-pointer transition-transform hover:scale-110"
                                >
                                  <Star
                                    className={`h-4 w-4 ${
                                      filled ? "fill-amber-400 text-amber-300" : "text-slate-600"
                                    }`}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                        <select
                          aria-label={`Statut pour ${row.perfume_name}`}
                          value={row.collection_status}
                          onChange={(e) =>
                            handleUpdatePerfumeStatus(
                              row.id,
                              e.target.value as SavedPerfumeRow["collection_status"]
                            )
                          }
                          className="glass-input rounded-full px-3 py-1 text-xs cursor-pointer"
                        >
                          {Object.entries(STATUS_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k} className="bg-[#0d101b] text-white">
                              {lbl}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => handleDeletePerfume(row.id)}
                          aria-label={`Supprimer ${row.perfume_name}`}
                          className="rounded-full p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            ) : (
              <GlassCard padding="lg" className="text-center space-y-3">
                <Bookmark className="h-7 w-7 text-amber-300 mx-auto" />
                <h2 className="text-lg font-semibold text-white">Votre collection est vide</h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Parcourez les 140 228 fragrances du catalogue et ajoutez vos coups de cœur, flacons possédés ou envies.
                </p>
                <Link
                  href="/explorer"
                  className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-amber-400/20 px-5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 transition-colors"
                >
                  Explorer le catalogue →
                </Link>
              </GlassCard>
            )}
          </div>
        )}

        {/* TAB 2: SAVED DUPES */}
        {tab === "dupes" && (
          <div className="space-y-4">
            {dupes.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {dupes.map((pair) => (
                  <GlassCard key={pair.id} padding="md" hoverable className="space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-400">
                            Parfum de référence
                          </span>
                          <Link
                            href={`/parfum/${pair.reference_perfume_id}`}
                            className="block text-sm font-semibold text-white hover:text-amber-200 truncate"
                          >
                            {pair.reference_perfume_name}{" "}
                            <span className="text-slate-400 font-normal">• {pair.reference_brand}</span>
                          </Link>
                        </div>

                        <div className="border-l-2 border-amber-400/50 pl-3">
                          <span className="text-[10px] uppercase tracking-wider text-amber-300">
                            Alternative Orientale
                          </span>
                          <Link
                            href={`/parfum/${pair.dupe_perfume_id}`}
                            className="block text-base font-semibold text-amber-100 hover:text-amber-200 truncate"
                          >
                            {pair.dupe_perfume_name}
                          </Link>
                          <p className="text-xs text-slate-400">{pair.dupe_brand}</p>
                        </div>
                      </div>

                      {pair.similarity_score !== null && (
                        <DupeMatchRing similarityScore={pair.similarity_score} size={62} />
                      )}
                    </div>

                    {pair.shared_notes && pair.shared_notes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {pair.shared_notes.slice(0, 6).map((note) => (
                          <span
                            key={note}
                            className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-slate-200"
                          >
                            {note}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-white/10 pt-3">
                      <Link
                        href={`/parfum/${pair.dupe_perfume_id}`}
                        className="text-xs font-medium text-amber-200 hover:text-amber-100"
                      >
                        Voir la fiche du dupe →
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteDupe(pair.id)}
                        aria-label={`Supprimer la comparaison ${pair.dupe_perfume_name}`}
                        className="rounded-full p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </GlassCard>
                ))}
              </div>
            ) : (
              <GlassCard padding="lg" className="text-center space-y-3">
                <GitCompareArrows className="h-7 w-7 text-amber-300 mx-auto" />
                <h2 className="text-lg font-semibold text-white">Aucune comparaison sauvegardée</h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Ouvrez n&apos;importe quelle fiche parfum et cliquez sur « Sauvegarder ce dupe » pour constituer votre liste d&apos;alternatives orientales.
                </p>
                <Link
                  href="/explorer"
                  className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-amber-400/20 px-5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 transition-colors"
                >
                  Trouver un Dupe Oriental →
                </Link>
              </GlassCard>
            )}
          </div>
        )}

        {/* TAB 3: SAVED AI PREDICTIONS */}
        {tab === "predictions" && (
          <div className="space-y-4">
            {predictions.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {predictions.map((pred) => {
                  const pTheme = getOlfactoryTheme(pred.olfactory_family);
                  const allNotes = [...pred.top_notes, ...pred.middle_notes, ...pred.base_notes].slice(0, 8);
                  return (
                    <GlassCard key={pred.id} padding="md" className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {pred.formula_hash.startsWith("layering:") && (
                              <span className="inline-block rounded-full border border-amber-300/45 bg-amber-400/18 px-2.5 py-0.5 text-[10px] font-semibold text-amber-100">
                                Layering Oriental
                              </span>
                            )}
                            <span
                              className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                              style={{
                                backgroundColor: pTheme.badgeBg,
                                border: `1px solid ${pTheme.badgeBorder}`,
                                color: pTheme.badgeText,
                              }}
                            >
                              {pTheme.labelFr}
                            </span>
                            <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-300">
                              {CONCENTRATION_LABELS[pred.concentration_type]?.short ?? pred.concentration_type}
                            </span>
                            <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-300">
                              {GENDER_LABELS_FR[pred.gender] ?? pred.gender}
                            </span>
                          </div>
                          <h3 className="font-display text-xl font-medium text-white truncate pt-0.5">
                            {pred.formula_label}
                          </h3>
                          <p className="text-[11px] text-slate-400">
                            {new Date(pred.created_at).toLocaleDateString("fr-FR", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeletePrediction(pred.id)}
                          aria-label={`Supprimer la prédiction ${pred.formula_label}`}
                          className="rounded-full p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5 text-center">
                        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                          <p className="text-[10px] uppercase tracking-wider text-slate-400">Tenue</p>
                          <p className="font-mono text-sm font-bold text-amber-200 mt-0.5">
                            {Number(pred.longevity_score).toFixed(2)}/5
                          </p>
                          <p className="text-[10px] text-slate-300 truncate">{pred.longevity_label}</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                          <p className="text-[10px] uppercase tracking-wider text-slate-400">Sillage</p>
                          <p className="font-mono text-sm font-bold text-amber-200 mt-0.5">
                            {Number(pred.sillage_score).toFixed(2)}/4
                          </p>
                          <p className="text-[10px] text-slate-300 truncate">{pred.sillage_label}</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                          <p className="text-[10px] uppercase tracking-wider text-slate-400">Saison</p>
                          <p className="text-xs font-semibold text-white mt-1">
                            {SEASON_LABELS_FR[pred.dominant_season] ?? pred.dominant_season}
                          </p>
                          <p className="text-[10px] text-slate-300 capitalize">
                            {pred.dominant_daypart === "night" ? "Soirée / Nuit" : "Journée"}
                          </p>
                        </div>
                      </div>

                      {allNotes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {allNotes.map((n) => (
                            <span
                              key={n}
                              className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-slate-300"
                            >
                              {n}
                            </span>
                          ))}
                        </div>
                      )}
                    </GlassCard>
                  );
                })}
              </div>
            ) : (
              <GlassCard padding="lg" className="text-center space-y-3">
                <FlaskConical className="h-7 w-7 text-amber-300 mx-auto" />
                <h2 className="text-lg font-semibold text-white">Aucune prédiction IA enregistrée</h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Lancez une estimation dans le Studio Prédictif IA ou sauvegardez un duo depuis le Simulateur de Layering Oriental pour le retrouver ici.
                </p>
                <Link
                  href="/predicteur"
                  className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-amber-400/20 px-5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 transition-colors"
                >
                  Ouvrir le Studio Prédictif IA →
                </Link>
              </GlassCard>
            )}
          </div>
        )}

        {/* TAB 4: PROFILE */}
        {tab === "profile" && (
          <GlassCard padding="lg" className="max-w-2xl space-y-5">
            <div>
              <h2 className="text-xl font-semibold text-white">Mon Profil Olfactif</h2>
              <p className="mt-1 text-xs text-slate-400">
                Votre famille signature adapte automatiquement l&apos;ambiance lumineuse de votre Garde-Robe.
              </p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="prof-display" className="block text-xs font-medium text-slate-200">
                    Nom affiché
                  </label>
                  <input
                    id="prof-display"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex. Amaury"
                    className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="prof-user" className="block text-xs font-medium text-slate-200">
                    Pseudo unique (optionnel)
                  </label>
                  <input
                    id="prof-user"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="ex. nez_oriental"
                    className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-200">
                  Famille olfactive signature
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {OLFACTORY_FAMILY_LIST.map((f) => {
                    const active = favoriteFamily === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFavoriteFamily(f.id)}
                        className={`rounded-2xl p-3 text-left border transition-all cursor-pointer ${
                          active
                            ? "border-amber-300/60 bg-white/[0.12]"
                            : "border-white/12 bg-white/[0.03] hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={f.iconAsset}
                            alt={f.heroIngredientLabel}
                            width={28}
                            height={28}
                            loading="lazy"
                            className="h-7 w-7 shrink-0 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)]"
                          />
                          <p className="text-xs font-semibold text-white">{f.labelFr}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {profileFeedback && (
                <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {profileFeedback}
                </p>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-2.5 text-xs font-semibold text-slate-950 hover:from-amber-400 hover:to-amber-500 transition-all cursor-pointer disabled:opacity-60"
              >
                {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Enregistrer mon profil
              </button>
            </form>

            {/* RGPD Self-Service Section: Art. 15/20 Export & Art. 17 Erasure */}
            <div className="pt-6 mt-6 border-t border-white/10 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <ShieldCheck className="h-4 w-4 text-emerald-300" />
                    Mes Données &amp; Confidentialité (RGPD)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Hébergement UE (Paris) • Zéro donnée personnelle utilisée dans les modèles IA.{" "}
                    <Link href="/confidentialite" className="text-amber-200 underline underline-offset-2">
                      Politique de confidentialité
                    </Link>
                  </p>
                </div>
              </div>

              {rgpdError && (
                <p className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-100">
                  {rgpdError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleExportMyData}
                  disabled={exportingData}
                  className="inline-flex items-center gap-2 rounded-full border border-white/18 bg-white/[0.06] px-4 py-2 text-xs font-medium text-slate-100 hover:border-amber-300/45 hover:text-amber-100 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {exportingData ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-amber-300" />
                  )}
                  Exporter mes données (JSON)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteConfirm((v) => !v);
                    setDeleteConfirmText("");
                    setRgpdError(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-rose-400/35 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Supprimer mon compte
                </button>
              </div>

              {showDeleteConfirm && (
                <div className="rounded-2xl border border-rose-400/40 bg-rose-950/30 p-4 space-y-3">
                  <div className="flex items-start gap-2 text-xs text-rose-100">
                    <AlertTriangle className="h-4 w-4 text-rose-300 shrink-0 mt-0.5" />
                    <p>
                      Action irréversible : votre compte, votre profil, votre Garde-Robe, vos duels et toutes vos prédictions/layerings IA sauvegardés seront définitivement effacés en cascade. Tapez <strong className="text-white">SUPPRIMER</strong> pour confirmer.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="Tapez SUPPRIMER"
                      className="glass-input rounded-xl px-3.5 py-2 text-xs w-44"
                    />
                    <button
                      type="button"
                      disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== "SUPPRIMER"}
                      onClick={handleDeleteAccount}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/60 bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      {deletingAccount && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Confirmer la suppression définitive
                    </button>
                  </div>
                </div>
              )}
            </div>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
