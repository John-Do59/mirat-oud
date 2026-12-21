import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/navigation";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "Connexion & Inscription",
  description:
    "Connectez-vous à votre Garde-Robe olfactive Mir'at Oud pour sauvegarder vos parfums et vos comparaisons d'alternatives orientales.",
  robots: { index: false, follow: false },
};

interface ConnexionPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function ConnexionPage({ searchParams }: ConnexionPageProps) {
  const { next } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect(sanitizeNextPath(next, "/"));
  }

  return <AuthForm nextPath={next} />;
}
