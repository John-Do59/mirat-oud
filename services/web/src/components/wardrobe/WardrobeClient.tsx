"use client";

import React, { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { FlaskConical, GitCompareArrows, Heart, LogOut, Sparkles, User } from "lucide-react";
import type {
  OlfactoryFamily,
  SavedDupeRow,
  SavedPerfumeRow,
  SavedPredictionRow,
  UserProfile,
} from "@/lib/types";
import { getOlfactoryTheme } from "@/lib/olfactory";
import { createClient } from "@/lib/supabase/client";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { WardrobePerfumesTab } from "@/components/wardrobe/WardrobePerfumesTab";
import { WardrobeDupesTab } from "@/components/wardrobe/WardrobeDupesTab";
import { WardrobePredictionsTab } from "@/components/wardrobe/WardrobePredictionsTab";
import { WardrobeProfileRgpdTab } from "@/components/wardrobe/WardrobeProfileRgpdTab";

interface WardrobeClientProps {
  userEmail: string;
  userId: string;
  initialTab?: "collection" | "dupes" | "predictions" | "profile";
  initialProfile: UserProfile | null;
  initialPerfumes: SavedPerfumeRow[];
  initialDupes: SavedDupeRow[];
  initialPredictions: SavedPredictionRow[];
}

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
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [rgpdError, setRgpdError] = useState<string | null>(null);

  const theme = getOlfactoryTheme(favoriteFamily);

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
      const [profileRes, perfumesRes, dupesRes, predictionsRes, feedbackRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase
          .from("saved_perfumes")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("saved_dupes")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("saved_predictions")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("recommendation_feedback")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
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
        recommendation_feedback: feedbackRes.error ? [] : (feedbackRes.data ?? []),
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
              <p className="text-[11px] text-slate-300">Duels sauvés</p>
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
              { id: "dupes", label: `Mes Comparaisons (${dupes.length})`, icon: GitCompareArrows },
              {
                id: "predictions",
                label: `Mes Prédictions IA (${predictions.length})`,
                icon: FlaskConical,
              },
              { id: "profile", label: "Mon Profil Olfactif", icon: User },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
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

        {tab === "collection" && (
          <WardrobePerfumesTab
            perfumes={perfumes}
            onRatePerfume={handleRatePerfume}
            onUpdateStatus={handleUpdatePerfumeStatus}
            onDeletePerfume={handleDeletePerfume}
          />
        )}

        {tab === "dupes" && (
          <WardrobeDupesTab dupes={dupes} onDeleteDupe={handleDeleteDupe} />
        )}

        {tab === "predictions" && (
          <WardrobePredictionsTab
            predictions={predictions}
            onDeletePrediction={handleDeletePrediction}
          />
        )}

        {tab === "profile" && (
          <WardrobeProfileRgpdTab
            displayName={displayName}
            username={username}
            favoriteFamily={favoriteFamily}
            savingProfile={savingProfile}
            profileFeedback={profileFeedback}
            exportingData={exportingData}
            deletingAccount={deletingAccount}
            rgpdError={rgpdError}
            onDisplayNameChange={setDisplayName}
            onUsernameChange={setUsername}
            onFavoriteFamilyChange={setFavoriteFamily}
            onSaveProfile={handleSaveProfile}
            onExportData={handleExportMyData}
            onDeleteAccount={handleDeleteAccount}
            onClearRgpdError={() => setRgpdError(null)}
          />
        )}
      </div>
    </div>
  );
}
