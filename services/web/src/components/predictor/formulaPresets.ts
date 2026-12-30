import type { ConcentrationType, OlfactoryFamily } from "@/lib/types";

export interface FormulaPreset {
  id: string;
  label: string;
  subtitle: string;
  olfactory_family: OlfactoryFamily;
  concentration_type: ConcentrationType;
  gender: "male" | "female" | "unisex";
  is_oriental_house: boolean;
  brand: string;
  accords: Record<string, number>;
  top_notes: string[];
  middle_notes: string[];
  base_notes: string[];
}

export const FORMULA_PRESETS: FormulaPreset[] = [
  {
    id: "oud_royal",
    label: "Extrait Oud & Safran Royal",
    subtitle: "Extrait de Parfum • Maison Orientale",
    olfactory_family: "amber_oriental",
    concentration_type: "extrait",
    gender: "unisex",
    is_oriental_house: true,
    brand: "Lattafa Perfumes",
    accords: {
      oud: 95,
      amber: 88,
      "warm spicy": 76,
      woody: 72,
      leather: 55,
      rose: 45,
    },
    top_notes: ["Saffron", "Bergamot", "Nutmeg"],
    middle_notes: ["Agarwood (Oud)", "Turkish Rose", "Incense"],
    base_notes: ["Amber", "Sandalwood", "Patchouli", "Benzoin"],
  },
  {
    id: "vanille_orientale",
    label: "Vanille Bourbon & Tonka",
    subtitle: "EDP Intense • Gourmand Ambré",
    olfactory_family: "gourmand",
    concentration_type: "edp_intense",
    gender: "unisex",
    is_oriental_house: true,
    brand: "Maison Alhambra",
    accords: {
      vanilla: 96,
      sweet: 90,
      amber: 78,
      "warm spicy": 64,
      woody: 42,
    },
    top_notes: ["Cinnamon", "Cardamom", "Bergamot"],
    middle_notes: ["Praline", "Dates", "Caramel"],
    base_notes: ["Vanilla", "Tonka Bean", "Benzoin", "Musk"],
  },
  {
    id: "cologne_ete",
    label: "Cologne Agrumes & Néroli",
    subtitle: "Eau de Cologne • Frais Hespéridé",
    olfactory_family: "fresh_citrus",
    concentration_type: "edc",
    gender: "unisex",
    is_oriental_house: false,
    brand: "",
    accords: {
      citrus: 95,
      "fresh spicy": 65,
      aromatic: 70,
      woody: 30,
      musky: 25,
    },
    top_notes: ["Bergamot", "Lemon", "Grapefruit"],
    middle_notes: ["Neroli", "Lavender", "Petitgrain"],
    base_notes: ["Vetiver", "White Musk", "Cedar"],
  },
];

export const CORE_ACCORDS = [
  "oud",
  "amber",
  "woody",
  "warm spicy",
  "vanilla",
  "sweet",
  "rose",
  "citrus",
  "fresh spicy",
  "leather",
  "powdery",
  "aromatic",
  "musky",
];

export const QUICK_NOTES_BY_TIER: Record<"top" | "middle" | "base", string[]> = {
  top: [
    "Bergamot",
    "Saffron",
    "Cardamom",
    "Pink Pepper",
    "Lemon",
    "Cinnamon",
    "Lavender",
    "Apple",
  ],
  middle: [
    "Agarwood (Oud)",
    "Turkish Rose",
    "Jasmine",
    "Incense",
    "Iris",
    "Praline",
    "Patchouli",
    "Neroli",
  ],
  base: [
    "Amber",
    "Vanilla",
    "Sandalwood",
    "Tonka Bean",
    "Musk",
    "Cedar",
    "Benzoin",
    "Leather",
    "Vetiver",
  ],
};
