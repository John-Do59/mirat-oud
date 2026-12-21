import React, { Suspense } from "react";
import type { Metadata } from "next";
import { ExplorerClient } from "@/components/explorer/ExplorerClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explorer 140 237 Parfums & Maisons Orientales",
  description:
    "Recherchez parmi 140 237 fragrances et 71 maisons de parfumerie orientale (Lattafa, Armaf, Rasasi, Afnan, Al Haramain, French Avenue…). Filtrez par famille olfactive, concentration et genre.",
  alternates: {
    canonical: "/explorer",
  },
};

export default function ExplorerPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-6 py-16 text-sm text-slate-400">
          Chargement du catalogue olfactif…
        </div>
      }
    >
      <ExplorerClient />
    </Suspense>
  );
}
