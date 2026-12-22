import React from "react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, BookOpen, Scale, Server, ShieldCheck } from "lucide-react";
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
    title: t("legalTitle"),
    description: t("legalDescription"),
    alternates: buildHreflangAlternates("/mentions-legales", locale),
  };
}

export default async function LegalNoticePage({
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
          <span className="rounded-full border border-amber-300/35 bg-amber-400/12 px-3 py-1 text-[11px] font-medium text-amber-200">
            {isEn ? "French LCEN Compliance • miratoud.com" : "Conformité LCEN • miratoud.com"}
          </span>
        </div>

        <GlassCard padding="lg" className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-amber-300/90">
            <Scale className="h-4 w-4" />
            {isEn ? "Regulatory Information" : "Informations Réglementaires"}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-medium text-white">
            {isEn ? "Legal Notice" : "Mentions Légales"}
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            {isEn ? (
              <>
                In accordance with French Law No. 2004-575 of June 21, 2004 on Confidence in the
                Digital Economy (LCEN), this notice specifies the publisher and hosting details of{" "}
                <strong className="text-white">miratoud.com</strong>.
              </>
            ) : (
              <>
                Conformément aux dispositions de la loi n° 2004-575 du 21 juin 2004 pour la confiance
                dans l&apos;économie numérique (LCEN), les présentes mentions précisent
                l&apos;identité de l&apos;éditeur et de l&apos;hébergeur du site{" "}
                <strong className="text-white">miratoud.com</strong>.
              </>
            )}
          </p>
        </GlassCard>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <GlassCard padding="md" className="space-y-3">
            <div className="flex items-center gap-2 text-amber-200 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4" />
              {isEn ? "1. Site Publisher (Non-Commercial)" : "1. Éditeur du site (non professionnel)"}
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {isEn ? (
                <>
                  <strong className="text-white">miratoud.com</strong> is an independent,
                  non-commercial personal olfactory intelligence project for informational and
                  educational purposes, published in a non-professional capacity by{" "}
                  <strong className="text-white">Amaury Rammanat</strong> (project label{" "}
                  <em className="text-slate-200">Mory AI Labs</em>).
                </>
              ) : (
                <>
                  Le site <strong className="text-white">miratoud.com</strong> est un projet
                  personnel indépendant d&apos;intelligence olfactive à vocation informative et
                  démonstrative (non commercial), édité à titre non professionnel par{" "}
                  <strong className="text-white">Amaury Rammanat</strong> (label projet{" "}
                  <em className="text-slate-200">Mory AI Labs</em>).
                </>
              )}
            </p>
            <p className="text-xs leading-relaxed text-slate-300">
              {isEn ? "Email contact: " : "Contact électronique : "}
              <a
                href="mailto:contact@miratoud.com"
                className="text-amber-200 underline underline-offset-2 hover:text-amber-100"
              >
                contact@miratoud.com
              </a>
            </p>
          </GlassCard>

          <GlassCard padding="md" className="space-y-3">
            <div className="flex items-center gap-2 text-amber-200 text-sm font-semibold">
              <Server className="h-4 w-4" />
              {isEn ? "2. Hosting (France / EU)" : "2. Hébergement (France / UE)"}
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {isEn
                ? "Domain name, email, and application hosting: "
                : "Nom de domaine, messagerie et hébergement applicatif : "}
              <strong className="text-white">OVH SAS (OVHcloud)</strong> — 2 rue Kellermann, 59100
              Roubaix, France (www.ovhcloud.com).
            </p>
            <p className="text-xs leading-relaxed text-slate-300">
              {isEn
                ? "Authentication and encrypted user database (GDPR): "
                : "Authentification et base utilisateurs chiffrée (RGPD) : "}
              <strong className="text-white">
                {isEn
                  ? "Supabase (EU Paris region — eu-west-3)"
                  : "Supabase (région UE Paris — eu-west-3)"}
              </strong>
              .
            </p>
          </GlassCard>
        </div>

        <GlassCard padding="lg" className="space-y-5 text-xs sm:text-sm leading-relaxed text-slate-300">
          <section className="space-y-1.5">
            <h2 className="font-display text-xl font-medium text-white">
              {isEn
                ? "3. Intellectual Property & Editorial Independence"
                : "3. Propriété intellectuelle & Indépendance éditoriale"}
            </h2>
            {isEn ? (
              <>
                <p>
                  <strong className="text-white">Mir&apos;at Oud</strong> is an independent platform
                  that is neither affiliated with, sponsored by, nor endorsed by any perfume house
                  mentioned in the catalog. Brand and fragrance names belong exclusively to their
                  respective trademark owners and are referenced solely for informational
                  identification and objective olfactory analysis.
                </p>
                <p>
                  Out of strict respect for copyright and trademark law,{" "}
                  <strong className="text-white">
                    no third-party official bottle photographs
                  </strong>{" "}
                  are collected or displayed on this website: all flacon silhouettes and ingredient
                  visuals are original creations made for Mir&apos;at Oud.
                </p>
              </>
            ) : (
              <>
                <p>
                  <strong className="text-white">Mir&apos;at Oud</strong> est une plateforme
                  indépendante qui n&apos;est affiliée, sponsorisée ni approuvée par aucune des
                  maisons de parfumerie mentionnées dans le catalogue. Les noms de marques et de
                  fragrances cités appartiennent exclusivement à leurs propriétaires respectifs et
                  ne sont mentionnés qu&apos;à des fins d&apos;identification informative et
                  d&apos;analyse olfactive objective.
                </p>
                <p>
                  Par respect strict du droit d&apos;auteur et du droit des marques,{" "}
                  <strong className="text-white">
                    aucune photographie officielle de flacon de marque tierce
                  </strong>{" "}
                  n&apos;est collectée ou affichée sur ce site : l&apos;ensemble des silhouettes de
                  flacons et visuels d&apos;ingrédients sont des créations originales propres à
                  Mir&apos;at Oud.
                </p>
              </>
            )}
          </section>

          <section className="space-y-1.5">
            <div className="flex items-center gap-2 text-white">
              <BookOpen className="h-4 w-4 text-amber-300" />
              <h2 className="font-display text-xl font-medium text-white">
                {isEn ? "4. Open Sources & Attributions" : "4. Sources ouvertes & Attributions"}
              </h2>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
              <li>
                {isEn ? "Molecular physicochemical properties: " : "Propriétés physico-chimiques moléculaires : "}
                <strong className="text-white">
                  PubChem PUG-REST (NIH — National Library of Medicine)
                </strong>
                {isEn ? ", public domain." : ", domaine public."}
              </li>
              <li>
                {isEn ? "Official FX rates: " : "Taux de change officiels : "}
                <strong className="text-white">Frankfurter API v2</strong>{" "}
                {isEn
                  ? "(European Central Bank data, MIT license)."
                  : "(données Banque Centrale Européenne, licence MIT)."}
              </li>
              <li>
                {isEn
                  ? "Perfume house metadata & aromatic materials: "
                  : "Métadonnées de maisons et matières aromatiques : "}
                <strong className="text-white">Scento Open Perfume Database</strong>{" "}
                {isEn ? "and " : "et "}
                <strong className="text-white">10ml Perfume Prices</strong>{" "}
                {isEn ? "under " : "sous licence "}
                <strong className="text-white">Creative Commons CC BY 4.0</strong>.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-xl font-medium text-white">
              {isEn ? "5. Personal Data & Cookies" : "5. Données personnelles & Cookies"}
            </h2>
            <p>
              {isEn ? (
                <>
                  For full details on personal data processing, strictly necessary technical
                  cookies, and exercising your rights (access, JSON export, permanent deletion),
                  please review our{" "}
                  <Link
                    href="/confidentialite"
                    className="text-amber-200 underline underline-offset-2 hover:text-amber-100"
                  >
                    Privacy Policy &amp; GDPR
                  </Link>
                  .
                </>
              ) : (
                <>
                  Pour toute information sur le traitement de vos données personnelles, la gestion
                  des cookies techniques et l&apos;exercice de vos droits (accès, export JSON,
                  suppression définitive), consultez notre{" "}
                  <Link
                    href="/confidentialite"
                    className="text-amber-200 underline underline-offset-2 hover:text-amber-100"
                  >
                    Politique de Confidentialité &amp; RGPD
                  </Link>
                  .
                </>
              )}
            </p>
          </section>
        </GlassCard>
      </div>
    </div>
  );
}
