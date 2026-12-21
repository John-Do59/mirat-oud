import React from "react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, Database, Download, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { buildHreflangAlternates } from "@/lib/seo";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  const t = await getTranslations({ locale, namespace: "metadata" });
  return {
    title: t("privacyTitle"),
    description: t("privacyDescription"),
    alternates: buildHreflangAlternates("/confidentialite", locale),
  };
}

export default async function PrivacyPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : "fr";
  setRequestLocale(locale);
  const isEn = locale === "en";

  return (
    <div className="relative">
      <AmbientOrbs family="amber_oriental" />

      <div className="mx-auto max-w-4xl px-4 sm:px-6 pb-20 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-amber-200 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isEn ? "Back to home" : "Retour à l'accueil"}
          </Link>
          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-medium text-emerald-200">
            {isEn ? "Version 2026-12 • EU Hosting (Paris)" : "Version 2026-12 • Hébergement UE (Paris)"}
          </span>
        </div>

        <GlassCard padding="lg" className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-amber-300/90">
            <ShieldCheck className="h-4 w-4" />
            {isEn ? "Data Protection & GDPR" : "Protection des Données & RGPD"}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-medium text-white">
            {isEn ? "Privacy Policy" : "Politique de Confidentialité"}
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            {isEn ? (
              <>
                At <strong className="text-white">Mir&apos;at Oud — Mory AI Labs</strong>, privacy
                is built in from day one (<em>Privacy by Design</em>). We strictly apply the EU
                General Data Protection Regulation (GDPR 2016/679) and the data minimization
                principle.
              </>
            ) : (
              <>
                Chez <strong className="text-white">Mir&apos;at Oud — Mory AI Labs</strong>, le
                respect de votre vie privée est intégré dès la conception (
                <em>Privacy by Design</em>). Nous appliquons strictement le Règlement Général sur la
                Protection des Données (UE 2016/679 — RGPD) et le principe de minimisation des
                données.
              </>
            )}
          </p>
        </GlassCard>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <GlassCard padding="md" className="space-y-3">
            <div className="flex items-center gap-2 text-amber-200 text-sm font-semibold">
              <Database className="h-4 w-4" />
              {isEn ? "1. Strictly Minimized Data" : "1. Données strictement minimisées"}
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {isEn
                ? "Browsing the catalog and perfume pages requires no account. If you create a personal space, we only store:"
                : "La consultation du catalogue et des fiches parfums ne nécessite aucun compte. Si vous créez un espace personnel, nous enregistrons uniquement :"}
            </p>
            <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
              {isEn ? (
                <>
                  <li>Your email address and encrypted password (secure authentication).</li>
                  <li>Your optional display name and signature olfactory family.</li>
                  <li>Your saved Wardrobe fragrances, alternative comparisons, and AI simulations.</li>
                  <li>The timestamp and version of your explicit GDPR consent.</li>
                </>
              ) : (
                <>
                  <li>Votre adresse e-mail et votre mot de passe chiffré (authentification sécurisée).</li>
                  <li>Votre nom affiché ou pseudo (optionnel) et votre famille olfactive signature.</li>
                  <li>Les parfums de votre Garde-Robe, vos comparaisons d&apos;alternatives sauvegardées et vos simulations IA.</li>
                  <li>La date et la version de votre consentement RGPD.</li>
                </>
              )}
            </ul>
          </GlassCard>

          <GlassCard padding="md" className="space-y-3">
            <div className="flex items-center gap-2 text-amber-200 text-sm font-semibold">
              <Lock className="h-4 w-4" />
              {isEn ? "2. Zero Personal Data in AI Models" : "2. Zéro donnée personnelle dans l'IA"}
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {isEn ? (
                <>
                  Our olfactory intelligence models (Oriental alternative ranking, longevity/sillage
                  prediction, and layering simulator) are trained and run{" "}
                  <strong className="text-white">
                    exclusively on public, anonymous olfactory features
                  </strong>{" "}
                  (note pyramids and accords).
                </>
              ) : (
                <>
                  Nos modèles d&apos;intelligence olfactive (recommandation d&apos;alternatives
                  orientales, estimation de tenue/sillage et simulateur de layering) sont entraînés
                  et exécutés{" "}
                  <strong className="text-white">
                    exclusivement sur des caractéristiques olfactives publiques et anonymes
                  </strong>{" "}
                  (pyramides de notes et accords).
                </>
              )}
            </p>
            <p className="text-xs leading-relaxed text-slate-300">
              {isEn
                ? "No personal data (email, profile, private wardrobe) is ever used to train AI models or shared with advertising third parties."
                : "Aucune donnée personnelle (e-mail, profil, historique privé) n'est utilisée pour entraîner nos modèles, ni transmise à des tiers publicitaires."}
            </p>
          </GlassCard>
        </div>

        <GlassCard padding="lg" className="space-y-5 text-xs sm:text-sm leading-relaxed text-slate-300">
          <section className="space-y-1.5">
            <h2 className="font-display text-xl font-medium text-white">
              {isEn
                ? "3. Purpose, Legal Basis & Retention"
                : "3. Finalités, base légale & durée de conservation"}
            </h2>
            <p>
              {isEn ? (
                <>
                  Your data is processed based on your{" "}
                  <strong className="text-white">explicit consent (Art. 6.1.a)</strong> and service
                  execution (Art. 6.1.b) to manage your account, sync your Wardrobe, and secure AI
                  Studio access. Data is kept while your account remains active, then{" "}
                  <strong className="text-white">immediately cascade-deleted</strong> upon account
                  closure (or after 3 years of inactivity).
                </>
              ) : (
                <>
                  Vos données sont traitées sur la base de votre{" "}
                  <strong className="text-white">consentement explicite (Art. 6.1.a)</strong> et de
                  l&apos;exécution du service (Art. 6.1.b) afin de gérer votre compte, synchroniser
                  votre Garde-Robe et sécuriser l&apos;accès au Studio Prédictif IA. Elles sont
                  conservées tant que votre compte reste actif, puis{" "}
                  <strong className="text-white">supprimées immédiatement en cascade</strong> dès la
                  clôture de votre compte (ou après 3 ans d&apos;inactivité).
                </>
              )}
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-xl font-medium text-white">
              {isEn
                ? "4. EU Hosting & Security (Art. 32)"
                : "4. Hébergement Union Européenne & Sécurité (Art. 32)"}
            </h2>
            <p>
              {isEn ? (
                <>
                  Account data is hosted in the European Union (
                  <strong className="text-white">Paris — eu-west-3</strong>), encrypted in transit
                  (TLS) and at rest. Every user table enforces Row-Level Security (RLS) so only your
                  authenticated account can read or modify your records.
                </>
              ) : (
                <>
                  Les données de votre compte sont hébergées au sein de l&apos;Union Européenne
                  (région <strong className="text-white">Paris — eu-west-3</strong>), chiffrées en
                  transit (TLS) et au repos. Chaque table utilisateur est protégée par une isolation
                  stricte par ligne : seul votre compte authentifié peut lire ou modifier vos
                  propres données.
                </>
              )}
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-xl font-medium text-white">
              {isEn ? "5. Strictly Necessary Cookies" : "5. Cookies strictement nécessaires"}
            </h2>
            <p>
              {isEn ? (
                <>
                  Mir&apos;at Oud only uses{" "}
                  <strong className="text-white">strictly necessary technical cookies</strong> for
                  secure session handling and language preference. Zero advertising cookies, zero
                  marketing trackers, and zero cross-site tracking are used.
                </>
              ) : (
                <>
                  Mir&apos;at Oud utilise uniquement des{" "}
                  <strong className="text-white">cookies techniques de session</strong>{" "}
                  indispensables à votre connexion sécurisée et au choix de langue. Aucun cookie
                  publicitaire, aucun traceur marketing et aucun pistage inter-sites ne sont
                  déposés.
                </>
              )}
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-xl font-medium text-white">
              {isEn
                ? "6. Exercise Your Rights Directly (GDPR Art. 15–20)"
                : "6. Exercer vos droits en toute autonomie (Art. 15 à 20 RGPD)"}
            </h2>
            <p>
              {isEn ? (
                <>
                  From{" "}
                  <Link
                    href="/garde-robe"
                    className="text-amber-200 underline underline-offset-2 hover:text-amber-100"
                  >
                    My Wardrobe → Profile Tab
                  </Link>
                  , you can exercise your GDPR rights at any time:
                </>
              ) : (
                <>
                  Depuis votre espace{" "}
                  <Link
                    href="/garde-robe"
                    className="text-amber-200 underline underline-offset-2 hover:text-amber-100"
                  >
                    Ma Garde-Robe → Onglet Mon Profil
                  </Link>
                  , vous pouvez à tout moment exercer directement vos droits :
                </>
              )}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="glass-capsule rounded-2xl p-3.5 flex items-start gap-2.5">
                <Download className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    {isEn ? "Right of access & portability" : "Droit d'accès & portabilité"}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {isEn
                      ? "Download all your personal records as structured JSON in one click."
                      : "Téléchargez l'intégralité de vos données au format structuré JSON en un clic."}
                  </p>
                </div>
              </div>
              <div className="glass-capsule rounded-2xl p-3.5 flex items-start gap-2.5">
                <Trash2 className="h-4 w-4 text-rose-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    {isEn ? "Right to erasure" : "Droit à l'effacement"}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {isEn
                      ? "Permanently delete your account and all saved items with immediate cascade."
                      : "Supprimez définitivement votre compte et toutes vos sauvegardes en cascade immédiate."}
                  </p>
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-400 pt-1">
              {isEn ? "Data controller: personal project " : "Responsable du traitement : projet personnel "}
              <strong className="text-slate-200">Mir&apos;at Oud (miratoud.com)</strong> — contact:{" "}
              <a
                href="mailto:contact@miratoud.com"
                className="text-amber-200 underline underline-offset-2 hover:text-amber-100"
              >
                contact@miratoud.com
              </a>
              . {isEn ? "Also see our " : "Consultez également nos "}
              <Link
                href="/mentions-legales"
                className="text-amber-200 underline underline-offset-2 hover:text-amber-100"
              >
                {isEn ? "Legal Notice" : "Mentions légales"}
              </Link>
              .{" "}
              {isEn
                ? "You may also file a complaint with the French Data Protection Authority (CNIL — www.cnil.fr)."
                : "En cas de désaccord, vous disposez du droit d'introduire une réclamation auprès de la CNIL (www.cnil.fr)."}
            </p>
          </section>
        </GlassCard>
      </div>
    </div>
  );
}
