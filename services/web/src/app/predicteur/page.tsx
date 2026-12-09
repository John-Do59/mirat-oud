import React from "react";
import type { Metadata } from "next";
import { PredictorClient } from "@/components/predictor/PredictorClient";

export const metadata: Metadata = {
  title: "Studio Prédictif IA",
  description:
    "Simulez une composition olfactive et estimez sa tenue, son sillage et sa saison idéale avec CatBoost v2 et explicabilité TreeSHAP.",
};

export default function PredictorPage() {
  return <PredictorClient />;
}
