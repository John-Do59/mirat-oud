import type { AppLocale } from "@/i18n/routing";
import type { ConcentrationType, OlfactoryFamily } from "./types";

export interface OlfactoryTheme {
  id: OlfactoryFamily;
  labelFr: string;
  labelEn: string;
  editorialTag: string;
  editorialTagEn: string;
  arabicAccent: string;
  description: string;
  descriptionEn: string;
  orbPrimary: string;
  orbSecondary: string;
  orbTertiary: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  juiceTop: string;
  juiceBottom: string;
  accentHex: string;
  iconAsset: string;
  macroAsset: string;
  heroIngredientLabel: string;
  heroIngredientLabelEn: string;
}

export const OLFACTORY_THEMES: Record<OlfactoryFamily, OlfactoryTheme> = {
  amber_oriental: {
    id: "amber_oriental",
    labelFr: "Ambré & Oud",
    labelEn: "Amber & Oud",
    editorialTag: "Oud Résineux • Ambre Chaud",
    editorialTagEn: "Resinous Oud • Warm Amber",
    arabicAccent: "عَنْبَر وَعُود",
    description: "Résines dorées, oud fumé, baumes sensuels et sillages nocturnes.",
    descriptionEn: "Golden resins, smoky oud, sensual balsams, and nocturnal trails.",
    orbPrimary: "#D97706",
    orbSecondary: "#FBBF24",
    orbTertiary: "#78350F",
    badgeBg: "var(--badge-amber-bg)",
    badgeBorder: "var(--badge-amber-border)",
    badgeText: "var(--badge-amber-text)",
    juiceTop: "#F59E0B",
    juiceBottom: "#78350F",
    accentHex: "#FBBF24",
    iconAsset: "/ingredients/oud.webp",
    macroAsset: "/brand/family-amber-oriental.webp",
    heroIngredientLabel: "Bois d'Oud",
    heroIngredientLabelEn: "Agarwood (Oud)",
  },
  woody_spicy: {
    id: "woody_spicy",
    labelFr: "Boisé Épicé",
    labelEn: "Woody Spicy",
    editorialTag: "Cèdre • Safran • Épices Sèches",
    editorialTagEn: "Cedar • Saffron • Dry Spices",
    arabicAccent: "خَشَبِي حَار",
    description: "Bois nobles, cardamome vibrante, vétiver fumé et élégance structurée.",
    descriptionEn: "Noble woods, vibrant cardamom, smoky vetiver, and structured elegance.",
    orbPrimary: "#9A3412",
    orbSecondary: "#F59E0B",
    orbTertiary: "#431407",
    badgeBg: "var(--badge-woody-bg)",
    badgeBorder: "var(--badge-woody-border)",
    badgeText: "var(--badge-woody-text)",
    juiceTop: "#D97706",
    juiceBottom: "#431407",
    accentHex: "#F59E0B",
    iconAsset: "/ingredients/sandalwood.webp",
    macroAsset: "/brand/family-woody-spicy.webp",
    heroIngredientLabel: "Bois de Santal",
    heroIngredientLabelEn: "Sandalwood",
  },
  floral_powdery: {
    id: "floral_powdery",
    labelFr: "Floral Poudré",
    labelEn: "Floral Powdery",
    editorialTag: "Rose de Taïf • Iris • Musc Blanc",
    editorialTagEn: "Taif Rose • Iris • White Musk",
    arabicAccent: "زَهْرِي بُودْرِي",
    description: "Pétales veloutés, iris noble, muscs coton et grâce intemporelle.",
    descriptionEn: "Velvety petals, noble iris, cotton musks, and timeless grace.",
    orbPrimary: "#BE185D",
    orbSecondary: "#C084FC",
    orbTertiary: "#500724",
    badgeBg: "var(--badge-floral-bg)",
    badgeBorder: "var(--badge-floral-border)",
    badgeText: "var(--badge-floral-text)",
    juiceTop: "#EC4899",
    juiceBottom: "#701A75",
    accentHex: "#E879F9",
    iconAsset: "/ingredients/rose.webp",
    macroAsset: "/brand/family-floral-powdery.webp",
    heroIngredientLabel: "Rose de Taïf",
    heroIngredientLabelEn: "Taif Rose",
  },
  fresh_citrus: {
    id: "fresh_citrus",
    labelFr: "Frais Hespéridé",
    labelEn: "Fresh Citrus",
    editorialTag: "Bergamote • Agrumes • Embruns",
    editorialTagEn: "Bergamot • Citrus • Marine Mist",
    arabicAccent: "مُنْعِش حَمْضِي",
    description: "Éclat hespéridé, bergamote cristalline, fraîcheur aromatique et lumière.",
    descriptionEn: "Crisp citrus sparkle, crystalline bergamot, aromatic freshness, and light.",
    orbPrimary: "#0284C7",
    orbSecondary: "#38BDF8",
    orbTertiary: "#0C4A6E",
    badgeBg: "var(--badge-citrus-bg)",
    badgeBorder: "var(--badge-citrus-border)",
    badgeText: "var(--badge-citrus-text)",
    juiceTop: "#38BDF8",
    juiceBottom: "#0369A1",
    accentHex: "#38BDF8",
    iconAsset: "/ingredients/bergamot.webp",
    macroAsset: "/brand/family-fresh-citrus.webp",
    heroIngredientLabel: "Bergamote",
    heroIngredientLabelEn: "Bergamot",
  },
  gourmand: {
    id: "gourmand",
    labelFr: "Gourmand & Vanille",
    labelEn: "Gourmand & Vanilla",
    editorialTag: "Vanille Bourbon • Tonka • Caramel",
    editorialTagEn: "Bourbon Vanilla • Tonka • Caramel",
    arabicAccent: "فَانِيلْيَا وَكَرَامِيل",
    description: "Gousse de vanille chaude, caramel ambré, café torréfié et praline addictive.",
    descriptionEn: "Warm vanilla bean, amber caramel, roasted coffee, and addictive praline.",
    orbPrimary: "#7C2D12",
    orbSecondary: "#FDBA74",
    orbTertiary: "#451A03",
    badgeBg: "var(--badge-gourmand-bg)",
    badgeBorder: "var(--badge-gourmand-border)",
    badgeText: "var(--badge-gourmand-text)",
    juiceTop: "#FB923C",
    juiceBottom: "#451A03",
    accentHex: "#FDBA74",
    iconAsset: "/ingredients/vanilla.webp",
    macroAsset: "/brand/family-gourmand.webp",
    heroIngredientLabel: "Vanille Bourbon",
    heroIngredientLabelEn: "Bourbon Vanilla",
  },
};

export const OLFACTORY_FAMILY_LIST: OlfactoryTheme[] = Object.values(OLFACTORY_THEMES);

export function getFamilyLabel(theme: OlfactoryTheme, locale: AppLocale = "fr"): string {
  return locale === "en" ? theme.labelEn : theme.labelFr;
}

export function getFamilyTag(theme: OlfactoryTheme, locale: AppLocale = "fr"): string {
  return locale === "en" ? theme.editorialTagEn : theme.editorialTag;
}

export function getFamilyDescription(theme: OlfactoryTheme, locale: AppLocale = "fr"): string {
  return locale === "en" ? theme.descriptionEn : theme.description;
}

export function getFamilyHeroIngredient(theme: OlfactoryTheme, locale: AppLocale = "fr"): string {
  return locale === "en" ? theme.heroIngredientLabelEn : theme.heroIngredientLabel;
}

export const CONCENTRATION_LABELS: Record<
  ConcentrationType,
  { label: string; labelEn: string; short: string; highlight: boolean }
> = {
  extrait: { label: "Extrait de Parfum", labelEn: "Extrait de Parfum", short: "Extrait", highlight: true },
  oil_attar: { label: "Huile / Attar", labelEn: "Perfume Oil / Attar", short: "Attar / Oil", highlight: true },
  elixir: { label: "Élixir / Absolu", labelEn: "Elixir / Absolu", short: "Elixir", highlight: true },
  edp_intense: { label: "Eau de Parfum Intense", labelEn: "Eau de Parfum Intense", short: "EDP Intense", highlight: true },
  parfum: { label: "Parfum", labelEn: "Parfum", short: "Parfum", highlight: true },
  edp: { label: "Eau de Parfum", labelEn: "Eau de Parfum", short: "EDP", highlight: false },
  edt: { label: "Eau de Toilette", labelEn: "Eau de Toilette", short: "EDT", highlight: false },
  edc: { label: "Eau de Cologne", labelEn: "Eau de Cologne", short: "EDC", highlight: false },
  mist: { label: "Brume / Mist", labelEn: "Body Mist", short: "Mist", highlight: false },
  unknown: { label: "Concentration non précisée", labelEn: "Unspecified concentration", short: "Standard", highlight: false },
};

export function getConcentrationLabel(
  concentration: ConcentrationType,
  locale: AppLocale = "fr"
): string {
  const entry = CONCENTRATION_LABELS[concentration] ?? CONCENTRATION_LABELS.unknown;
  return locale === "en" ? entry.labelEn : entry.label;
}

export const CONCENTRATION_FILTER_OPTIONS: ConcentrationType[] = [
  "extrait",
  "edp",
  "edp_intense",
  "elixir",
  "parfum",
  "oil_attar",
  "edt",
  "edc",
  "mist",
];

export const SEASON_LABELS_FR: Record<string, string> = {
  winter: "Hiver",
  spring: "Printemps",
  summer: "Été",
  autumn: "Automne",
};

export const SEASON_LABELS_EN: Record<string, string> = {
  winter: "Winter",
  spring: "Spring",
  summer: "Summer",
  autumn: "Autumn",
};

export function getSeasonLabel(season: string, locale: AppLocale = "fr"): string {
  return (locale === "en" ? SEASON_LABELS_EN : SEASON_LABELS_FR)[season] ?? season;
}

export const GENDER_LABELS_FR: Record<string, string> = {
  unisex: "Mixte",
  male: "Masculin",
  female: "Féminin",
};

export const GENDER_LABELS_EN: Record<string, string> = {
  unisex: "Unisex",
  male: "Masculine",
  female: "Feminine",
};

export function getGenderLabel(gender: string, locale: AppLocale = "fr"): string {
  return (locale === "en" ? GENDER_LABELS_EN : GENDER_LABELS_FR)[gender] ?? gender;
}

export function getOlfactoryTheme(family?: string | null): OlfactoryTheme {
  if (family && family in OLFACTORY_THEMES) {
    return OLFACTORY_THEMES[family as OlfactoryFamily];
  }
  return OLFACTORY_THEMES.amber_oriental;
}

/** Single source of truth for our 5 IP-compliant transparent luxury bottle WebP cutouts. */
export function getBottleAssetPath(family?: OlfactoryFamily | null): string {
  const resolved = family && family in OLFACTORY_THEMES ? family : "amber_oriental";
  return `/bottles/${resolved}.webp`;
}

/** Shared chromatic radial lighting palettes for 2.5D floating bottle chambers. */
export const FAMILY_STAGE_PALETTES: Record<OlfactoryFamily, { radial: string; glow: string }> = {
  amber_oriental: {
    radial:
      "radial-gradient(ellipse 80% 80% at 50% 48%, rgba(168, 102, 20, 0.48) 0%, rgba(36, 20, 10, 0.88) 54%, rgba(7, 6, 10, 0.98) 100%)",
    glow: "rgba(251, 191, 36, 0.42)",
  },
  gourmand: {
    radial:
      "radial-gradient(ellipse 80% 80% at 50% 48%, rgba(162, 46, 24, 0.56) 0%, rgba(56, 16, 14, 0.88) 52%, rgba(9, 6, 10, 0.98) 100%)",
    glow: "rgba(245, 158, 11, 0.42)",
  },
  woody_spicy: {
    radial:
      "radial-gradient(ellipse 80% 80% at 50% 48%, rgba(134, 54, 22, 0.50) 0%, rgba(30, 17, 18, 0.88) 54%, rgba(8, 7, 12, 0.98) 100%)",
    glow: "rgba(251, 146, 60, 0.38)",
  },
  floral_powdery: {
    radial:
      "radial-gradient(ellipse 80% 80% at 50% 48%, rgba(146, 28, 86, 0.48) 0%, rgba(42, 14, 34, 0.88) 54%, rgba(10, 7, 13, 0.98) 100%)",
    glow: "rgba(244, 114, 182, 0.36)",
  },
  fresh_citrus: {
    radial:
      "radial-gradient(ellipse 80% 80% at 50% 48%, rgba(14, 98, 142, 0.48) 0%, rgba(12, 26, 44, 0.88) 54%, rgba(7, 9, 15, 0.98) 100%)",
    glow: "rgba(56, 189, 248, 0.36)",
  },
};

export function getAccordColor(accordName: string): string {
  const key = accordName.toLowerCase();
  if (key.includes("oud") || key.includes("amber") || key.includes("balsamic")) return "#F59E0B";
  if (key.includes("vanilla") || key.includes("sweet") || key.includes("caramel") || key.includes("gourmand") || key.includes("honey")) return "#FDBA74";
  if (key.includes("woody") || key.includes("spicy") || key.includes("patchouli") || key.includes("tobacco") || key.includes("leather")) return "#EA580C";
  if (key.includes("rose") || key.includes("floral") || key.includes("iris") || key.includes("violet") || key.includes("powdery")) return "#E879F9";
  if (key.includes("citrus") || key.includes("fresh") || key.includes("aquatic") || key.includes("marine") || key.includes("ozonic")) return "#38BDF8";
  if (key.includes("green") || key.includes("aromatic") || key.includes("herbal") || key.includes("mossy")) return "#34D399";
  if (key.includes("fruity") || key.includes("cherry") || key.includes("tropical")) return "#FB7185";
  return "#CBD5E1";
}
