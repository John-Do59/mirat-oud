"use client";

import React, { useState } from "react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { buildLocalizedPath } from "@/lib/seo";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { sanitizeNextPath } from "@/lib/navigation";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";

interface AuthFormProps {
  nextPath?: string;
  confirmed?: boolean;
}

export function AuthForm({ nextPath, confirmed }: AuthFormProps) {
  const locale = useLocale() as AppLocale;
  const isEn = locale === "en";
  const safeNext = sanitizeNextPath(nextPath, buildLocalizedPath("/", locale));

  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rgpdAccepted, setRgpdAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(
    confirmed
      ? isEn
        ? "Your email address is confirmed! Sign in below to access your space."
        : "Votre adresse e-mail est confirmée ! Connectez-vous ci-dessous pour accéder à votre espace."
      : null
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    const supabase = createClient();

    try {
      if (mode === "forgot") {
        const trimmedEmail = email.trim();
        if (!trimmedEmail) {
          setErrorMsg("Veuillez saisir votre adresse e-mail.");
          return;
        }
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: origin ? `${origin}/auth/callback?next=/reinitialiser-mot-de-passe` : undefined,
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setInfoMsg(
          "Si un compte est associé à cette adresse, un e-mail de réinitialisation vient d'être envoyé. Cliquez sur le lien reçu pour choisir un nouveau mot de passe."
        );
        return;
      }

      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg(
            error.message === "Invalid login credentials"
              ? "Adresse e-mail ou mot de passe incorrect."
              : error.message
          );
          return;
        }
        window.location.assign(safeNext);
      } else {
        if (!rgpdAccepted) {
          setErrorMsg(
            "Veuillez accepter la politique de confidentialité pour créer votre espace personnel."
          );
          return;
        }
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: origin ? `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}` : undefined,
            data: {
              display_name: displayName.trim() || email.trim().split("@")[0],
              consent_accepted_at: new Date().toISOString(),
              consent_version: "2026-12",
            },
          },
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        if (data.session) {
          window.location.assign(safeNext);
        } else {
          setInfoMsg(
            "Compte créé ! Vérifiez votre boîte e-mail pour confirmer votre adresse puis accédez à votre Garde-Robe."
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative">
      <AmbientOrbs family="amber_oriental" />

      <div className="mx-auto max-w-5xl px-4 sm:px-6 pb-20 pt-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Editorial Visual Showcase Card */}
          <div className="neo-visual-card group lg:col-span-6 relative min-h-[360px] lg:min-h-[580px] flex flex-col justify-end p-7 sm:p-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/auth-signature-elixir.webp"
              alt="Affiche signature Mir'at Oud — Bois d'Oud, Vanille, Ambre et Élixir doré"
              className="theme-dark-only absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.03]"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/editorial-femme-pose.webp"
              alt="Mir'at Oud — Un nouvel Art de Vivre, salon haussmannien crème et or"
              className="theme-light-only absolute inset-0 h-full w-full object-cover object-top transition-transform duration-1000 ease-out group-hover:scale-[1.03]"
            />
            {/* Soft bottom-only dark gradient preserving centered glowing amber emblem & MIR'AT OUD title */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#050406]/95 via-[#050406]/70 to-transparent"
            />
            <div className="relative z-10 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-amber-200/90">
                {isEn ? "Digital House · by Mory AI Labs" : "Maison Digitale · by Mory AI Labs"}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-medium text-white leading-tight">
                {isEn ? (
                  <>
                    Your personal olfactory{" "}
                    <span className="italic text-gold-gradient">vault</span>
                  </>
                ) : (
                  <>
                    Votre écrin olfactif <span className="italic text-gold-gradient">personnel</span>
                  </>
                )}
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-200/90 max-w-md">
                {isEn
                  ? "Save your favorite bottles, Oriental alternative matchups, and access the AI Predictive Studio across all your devices."
                  : "Conservez vos flacons favoris, vos duels d'alternatives orientales et accédez au Studio Prédictif IA sur tous vos appareils."}
              </p>
            </div>
          </div>

          {/* Right Auth Glass Card */}
          <GlassCard padding="lg" className="lg:col-span-6 space-y-6 flex flex-col justify-center">
          <div className="text-center space-y-3">
            <div className="flex flex-col items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/mirat-oud-medallion-256.webp?v=2"
                alt="Mir'at Oud"
                width={84}
                height={84}
                className="h-20 w-20 rounded-full object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.85)]"
              />
              <div className="flex flex-col items-center leading-none">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-display text-2xl font-medium tracking-[0.02em] text-white">
                    Mir&apos;at <span className="italic text-amber-200/95">Oud</span>
                  </span>
                  <span lang="ar" dir="rtl" className="font-arabic text-arabic-gold text-xl">
                    مِرْآة العُود
                  </span>
                </div>
                <span className="mt-1 text-[9px] uppercase tracking-[0.26em] text-slate-400">
                  by Mory AI Labs
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-300">
              {isEn
                ? "Sync your Olfactory Wardrobe and Oriental alternative comparisons securely across all your devices."
                : "Synchronisez votre Garde-Robe olfactive et vos comparaisons d'alternatives orientales en toute sécurité sur tous vos appareils."}
            </p>
          </div>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label={isEn ? "Authentication mode" : "Mode d'authentification"}
            className="grid grid-cols-2 rounded-full border border-white/12 bg-white/[0.04] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => {
                setMode("login");
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`rounded-full py-2 text-xs font-semibold transition-all cursor-pointer ${
                mode === "login"
                  ? "bg-amber-400/25 text-amber-100 border border-amber-300/40"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {isEn ? "Sign in" : "Connexion"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              onClick={() => {
                setMode("signup");
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`rounded-full py-2 text-xs font-semibold transition-all cursor-pointer ${
                mode === "signup"
                  ? "bg-amber-400/25 text-amber-100 border border-amber-300/40"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {isEn ? "Create account" : "Créer un compte"}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <label htmlFor="auth-display-name" className="block text-xs font-medium text-slate-200">
                  {isEn ? "Display name (optional)" : "Nom affiché (optionnel)"}
                </label>
                <p id="display-name-hint" className="text-[11px] text-slate-400">
                  {isEn
                    ? "Visible only inside your private space."
                    : "Visible uniquement dans votre espace personnel."}
                </p>
                <input
                  id="auth-display-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  aria-describedby="display-name-hint"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={isEn ? "e.g., Amaury" : "Ex. Amaury"}
                  className="glass-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-200">
                {isEn ? "Email address" : "Adresse e-mail"}
              </label>
              <p id="email-hint" className="text-[11px] text-slate-400">
                {isEn
                  ? "Used to sync your collection across devices."
                  : "Utilisée pour retrouver votre collection sur tous vos appareils."}
              </p>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                required
                aria-describedby="email-hint email-error"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isEn ? "you@example.com" : "vous@exemple.com"}
                className="glass-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
              />
              <span
                id="email-error"
                className="field-error-msg items-center gap-1.5 text-[11px] text-rose-300"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {isEn ? "Please enter a valid email address." : "Veuillez saisir une adresse e-mail valide."}
              </span>
            </div>

            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-slate-200">
                    {isEn ? "Password" : "Mot de passe"}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-pressed={showPassword}
                    aria-label={
                      showPassword
                        ? isEn ? "Hide password" : "Masquer le mot de passe"
                        : isEn ? "Show password" : "Afficher le mot de passe"
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-amber-200 transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> {isEn ? "Hide" : "Masquer"}
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" /> {isEn ? "Show" : "Afficher"}
                      </>
                    )}
                  </button>
                </div>
                <p id="password-hint" className="text-[11px] text-slate-400">
                  {mode === "signup"
                    ? isEn
                      ? "At least 8 characters (password managers and paste supported)."
                      : "Au moins 8 caractères (gestionnaire de mots de passe et copier-coller pris en charge)."
                    : isEn
                      ? "Enter your account password."
                      : "Saisissez le mot de passe associé à votre compte."}
                </p>
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  minLength={8}
                  required
                  aria-describedby="password-hint password-error"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="glass-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
                />
                <span
                  id="password-error"
                  className="field-error-msg items-center gap-1.5 text-[11px] text-rose-300"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {isEn
                    ? "Password must be at least 8 characters."
                    : "Le mot de passe doit contenir au moins 8 caractères."}
                </span>
                {mode === "login" && (
                  <div className="flex justify-end pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="text-[11px] font-medium text-amber-200 hover:text-amber-100 hover:underline underline-offset-2 transition-colors cursor-pointer"
                    >
                      {isEn ? "Forgot password?" : "Mot de passe oublié ?"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === "forgot" && (
              <div className="rounded-xl border border-amber-300/20 bg-amber-400/[0.06] p-3 text-[11px] leading-relaxed text-slate-300">
                {isEn
                  ? "Enter your Mir'at Oud account email and we will send you a secure password reset link."
                  : "Saisissez l'adresse e-mail de votre compte Mir'at Oud : nous vous enverrons un lien sécurisé pour définir un nouveau mot de passe."}
              </div>
            )}

            {mode === "signup" && (
              <label
                htmlFor="auth-rgpd-consent"
                className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] leading-relaxed text-slate-300 cursor-pointer"
              >
                <input
                  id="auth-rgpd-consent"
                  type="checkbox"
                  checked={rgpdAccepted}
                  onChange={(e) => setRgpdAccepted(e.target.checked)}
                  required
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/25 bg-white/10 accent-amber-400 cursor-pointer"
                />
                <span>
                  {isEn ? (
                    <>
                      I accept the{" "}
                      <Link
                        href="/confidentialite"
                        className="text-amber-200 underline underline-offset-2 hover:text-amber-100"
                      >
                        Privacy Policy (GDPR)
                      </Link>{" "}
                      and minimal processing of my data for my Mir&apos;at Oud space (exportable and
                      deletable at any time).
                    </>
                  ) : (
                    <>
                      J&apos;accepte la{" "}
                      <Link
                        href="/confidentialite"
                        className="text-amber-200 underline underline-offset-2 hover:text-amber-100"
                      >
                        Politique de confidentialité (RGPD)
                      </Link>{" "}
                      et le traitement minimal de mes données pour mon espace Mir&apos;at Oud
                      (exportables et supprimables à tout moment).
                    </>
                  )}
                </span>
              </label>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-100"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-300 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/15 p-3 text-xs text-emerald-100"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(245,158,11,0.3)] hover:from-amber-400 hover:to-amber-500 transition-all cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === "login" ? (
                <Lock className="h-4 w-4" />
              ) : mode === "forgot" ? (
                <KeyRound className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {mode === "login"
                ? isEn ? "Sign in" : "Se connecter"
                : mode === "forgot"
                  ? isEn ? "Send reset link" : "Envoyer le lien de réinitialisation"
                  : isEn ? "Create my Wardrobe" : "Créer mon espace Garde-Robe"}
            </button>

            {mode === "forgot" && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-amber-200 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {isEn ? "Back to sign in" : "Retour à la connexion"}
                </button>
              </div>
            )}
          </form>

          <p className="text-center text-[11px] text-slate-400">
            {isEn
              ? "Your space and data remain strictly private and protected. "
              : "Votre espace et vos données restent strictement privés et protégés. "}
            <Link href="/explorer" className="text-amber-200 hover:underline">
              {isEn ? "Continue without an account" : "Continuer sans compte"}
            </Link>
          </p>
        </GlassCard>
        </div>
      </div>
    </div>
  );
}
