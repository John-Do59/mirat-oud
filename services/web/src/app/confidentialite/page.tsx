import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Database, Download, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { AmbientOrbs } from "@/components/glass/AmbientOrbs";
import { GlassCard } from "@/components/glass/GlassCard";

export const metadata: Metadata = {
  title: "Politique de confidentialité & RGPD",
  description:
    "Transparence, protection de vos données personnelles, hébergement UE et exercice de vos droits RGPD sur Mir'at Oud (miratoud.com).",
  alternates: {
    canonical: "/confidentialite",
  },
};

export default function PrivacyPolicyPage() {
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
            Retour à l&apos;accueil
          </Link>
          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-medium text-emerald-200">
            Version 2026-12 • Hébergement UE (Paris)
          </span>
        </div>

        <GlassCard padding="lg" className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-amber-300/90">
            <ShieldCheck className="h-4 w-4" />
            Protection des Données &amp; RGPD
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-medium text-white">
            Politique de Confidentialité
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Chez <strong className="text-white">Mir&apos;at Oud — Mory AI Labs</strong>, le respect de votre vie privée est intégré dès la conception (*Privacy by Design*). Nous appliquons strictement le Règlement Général sur la Protection des Données (UE 2016/679 — RGPD) et le principe de minimisation des données.
          </p>
        </GlassCard>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <GlassCard padding="md" className="space-y-3">
            <div className="flex items-center gap-2 text-amber-200 text-sm font-semibold">
              <Database className="h-4 w-4" />
              1. Données strictement minimisées
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              La consultation du catalogue et des fiches parfums ne nécessite aucun compte. Si vous créez un espace personnel, nous enregistrons uniquement :
            </p>
            <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
              <li>Votre adresse e-mail et votre mot de passe chiffré (authentification sécurisée).</li>
              <li>Votre nom affiché ou pseudo (optionnel) et votre famille olfactive signature.</li>
              <li>Les parfums de votre Garde-Robe, vos comparaisons d&apos;alternatives sauvegardées et vos simulations IA.</li>
              <li>La date et la version de votre consentement RGPD.</li>
            </ul>
          </GlassCard>

          <GlassCard padding="md" className="space-y-3">
            <div className="flex items-center gap-2 text-amber-200 text-sm font-semibold">
              <Lock className="h-4 w-4" />
              2. Zéro donnée personnelle dans l&apos;IA
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Nos modèles d&apos;intelligence olfactive (recommandation d&apos;alternatives orientales, estimation de tenue/sillage et simulateur de layering) sont entraînés et exécutés <strong className="text-white">exclusivement sur des caractéristiques olfactives publiques et anonymes</strong> (pyramides de notes et accords).
            </p>
            <p className="text-xs leading-relaxed text-slate-300">
              Aucune donnée personnelle (e-mail, profil, historique privé) n&apos;est utilisée pour entraîner nos modèles, ni transmise à des tiers publicitaires.
            </p>
          </GlassCard>
        </div>

        <GlassCard padding="lg" className="space-y-5 text-xs sm:text-sm leading-relaxed text-slate-300">
          <section className="space-y-1.5">
            <h2 className="font-display text-xl font-medium text-white">
              3. Finalités, base légale &amp; durée de conservation
            </h2>
            <p>
              Vos données sont traitées sur la base de votre <strong className="text-white">consentement explicite (Art. 6.1.a)</strong> et de l&apos;exécution du service (Art. 6.1.b) afin de gérer votre compte, synchroniser votre Garde-Robe et sécuriser l&apos;accès au Studio Prédictif IA. Elles sont conservées tant que votre compte reste actif, puis <strong className="text-white">supprimées immédiatement en cascade</strong> dès la clôture de votre compte (ou après 3 ans d&apos;inactivité).
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-xl font-medium text-white">
              4. Hébergement Union Européenne &amp; Sécurité (Art. 32)
            </h2>
            <p>
              Les données de votre compte sont hébergées au sein de l&apos;Union Européenne (région <strong className="text-white">Paris — eu-west-3</strong>), chiffrées en transit (TLS) et au repos. Chaque table utilisateur est protégée par une isolation stricte par ligne : seul votre compte authentifié peut lire ou modifier vos propres données.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-xl font-medium text-white">
              5. Cookies strictement nécessaires
            </h2>
            <p>
              Mir&apos;at Oud utilise uniquement des <strong className="text-white">cookies techniques de session</strong> indispensables à votre connexion sécurisée. Aucun cookie publicitaire, aucun traceur marketing et aucun pistage inter-sites ne sont déposés.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-xl font-medium text-white">
              6. Exercer vos droits en toute autonomie (Art. 15 à 20 RGPD)
            </h2>
            <p>
              Depuis votre espace{" "}
              <Link href="/garde-robe" className="text-amber-200 underline underline-offset-2 hover:text-amber-100">
                Ma Garde-Robe → Onglet Mon Profil
              </Link>
              , vous pouvez à tout moment exercer directement vos droits :
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="glass-capsule rounded-2xl p-3.5 flex items-start gap-2.5">
                <Download className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-white">Droit d&apos;accès &amp; portabilité</p>
                  <p className="text-[11px] text-slate-400">
                    Téléchargez l&apos;intégralité de vos données au format structuré JSON en un clic.
                  </p>
                </div>
              </div>
              <div className="glass-capsule rounded-2xl p-3.5 flex items-start gap-2.5">
                <Trash2 className="h-4 w-4 text-rose-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-white">Droit à l&apos;effacement</p>
                  <p className="text-[11px] text-slate-400">
                    Supprimez définitivement votre compte et toutes vos sauvegardes en cascade immédiate.
                  </p>
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-400 pt-1">
              Responsable du traitement : projet personnel <strong className="text-slate-200">Mir&apos;at Oud (miratoud.com)</strong> — contact :{" "}
              <a href="mailto:contact@miratoud.com" className="text-amber-200 underline underline-offset-2 hover:text-amber-100">
                contact@miratoud.com
              </a>
              . Consultez également nos{" "}
              <Link href="/mentions-legales" className="text-amber-200 underline underline-offset-2 hover:text-amber-100">
                Mentions légales
              </Link>
              . En cas de désaccord, vous disposez du droit d&apos;introduire une réclamation auprès de la <strong className="text-slate-200">CNIL</strong> (www.cnil.fr).
            </p>
          </section>
        </GlassCard>
      </div>
    </div>
  );
}
