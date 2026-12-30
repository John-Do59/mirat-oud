"use client";

import React, { useState } from "react";
import { Link } from "@/i18n/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { OlfactoryFamily } from "@/lib/types";
import { OLFACTORY_FAMILY_LIST } from "@/lib/olfactory";
import { GlassCard } from "@/components/glass/GlassCard";

interface WardrobeProfileRgpdTabProps {
  displayName: string;
  username: string;
  favoriteFamily: OlfactoryFamily;
  savingProfile: boolean;
  profileFeedback: string | null;
  exportingData: boolean;
  deletingAccount: boolean;
  rgpdError: string | null;
  onDisplayNameChange: (val: string) => void;
  onUsernameChange: (val: string) => void;
  onFavoriteFamilyChange: (val: OlfactoryFamily) => void;
  onSaveProfile: (e: React.FormEvent) => void;
  onExportData: () => void;
  onDeleteAccount: () => void;
  onClearRgpdError: () => void;
}

export function WardrobeProfileRgpdTab({
  displayName,
  username,
  favoriteFamily,
  savingProfile,
  profileFeedback,
  exportingData,
  deletingAccount,
  rgpdError,
  onDisplayNameChange,
  onUsernameChange,
  onFavoriteFamilyChange,
  onSaveProfile,
  onExportData,
  onDeleteAccount,
  onClearRgpdError,
}: WardrobeProfileRgpdTabProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  return (
    <GlassCard padding="lg" className="max-w-2xl space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-white">Mon Profil Olfactif</h2>
        <p className="mt-1 text-xs text-slate-400">
          Votre famille signature adapte automatiquement l&apos;ambiance lumineuse de votre
          Garde-Robe.
        </p>
      </div>

      <form onSubmit={onSaveProfile} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="prof-display" className="block text-xs font-medium text-slate-200">
              Nom affiché
            </label>
            <input
              id="prof-display"
              type="text"
              value={displayName}
              onChange={(e) => onDisplayNameChange(e.target.value)}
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
              onChange={(e) => onUsernameChange(e.target.value)}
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
                  onClick={() => onFavoriteFamilyChange(f.id)}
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
            onClick={onExportData}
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
              onClearRgpdError();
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
                Action irréversible : votre compte, votre profil, votre Garde-Robe et tous vos duels
                sauvegardés seront définitivement effacés en cascade. Tapez{" "}
                <strong className="text-white">SUPPRIMER</strong> pour confirmer.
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
                disabled={
                  deletingAccount || deleteConfirmText.trim().toUpperCase() !== "SUPPRIMER"
                }
                onClick={onDeleteAccount}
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
  );
}
