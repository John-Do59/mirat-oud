"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (password.length < 8) {
      setErrorMsg("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setSuccessMsg("Mot de passe mis à jour avec succès ! Redirection vers votre Garde-Robe…");
      setTimeout(() => {
        router.push("/garde-robe");
        router.refresh();
      }, 1200);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative">
      <AmbientOrbs family="amber_oriental" />

      <div className="mx-auto max-w-md px-4 sm:px-6 pb-20 pt-8">
        <GlassCard padding="lg" className="space-y-6">
          <div className="text-center space-y-2.5">
            <div className="flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/mirat-oud-medallion-256.webp?v=2"
                alt="Emblème officiel Mir'at Oud"
                width={72}
                height={72}
                className="h-16 w-16 rounded-full object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.85)]"
              />
            </div>
            <h1 className="font-display text-3xl font-medium text-white">
              Nouveau <span className="italic text-gold-gradient">mot de passe</span>
            </h1>
            <p className="text-xs text-slate-300">
              Choisissez un nouveau mot de passe sécurisé pour accéder à votre espace Mir&apos;at Oud.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="reset-password" className="block text-xs font-medium text-slate-200">
                  Nouveau mot de passe
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-amber-200 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Masquer
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Afficher
                    </>
                  )}
                </button>
              </div>
              <input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Au moins 8 caractères"
                className="glass-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reset-password-confirm" className="block text-xs font-medium text-slate-200">
                Confirmer le mot de passe
              </label>
              <input
                id="reset-password-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Répétez votre nouveau mot de passe"
                className="glass-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-100"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-300 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/15 p-3 text-xs text-emerald-100"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(245,158,11,0.3)] hover:from-amber-400 hover:to-amber-500 transition-all cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              Enregistrer mon nouveau mot de passe
            </button>
          </form>

          <p className="text-center text-[11px] text-slate-400">
            <Link href="/connexion" className="text-amber-200 hover:underline">
              Retour à la page de connexion
            </Link>
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
