import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Réinitialiser le mot de passe",
  description: "Définissez un nouveau mot de passe sécurisé pour votre espace personnel Mir'at Oud.",
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
