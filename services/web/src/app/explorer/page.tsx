import React, { Suspense } from "react";
import { ExplorerClient } from "@/components/explorer/ExplorerClient";

export const dynamic = "force-dynamic";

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
