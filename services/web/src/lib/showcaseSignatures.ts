import type { OlfactoryFamily } from "./types";
import { getBottleAssetPath } from "./olfactory";

export interface ShowcaseIngredientConfig {
  src: string;
  labelFr: string;
  labelEn: string;
  top: string;
  left: string;
  sizePx: number;
  depth: "front" | "mid" | "back";
  floatVariant: "a" | "b";
  rotateDeg: number;
}

export interface ShowcaseSignature {
  id: string;
  name: string;
  shortName: string;
  watermark: string;
  house: string;
  houseSlug: string;
  family: OlfactoryFamily;
  familyLabelFr: string;
  familyLabelEn: string;
  concentration: string;
  taglineFr: string;
  taglineEn: string;
  rating: string;
  longevity: string;
  sillage: string;
  topNotesFr: string;
  topNotesEn: string;
  heartNotesFr: string;
  heartNotesEn: string;
  baseNotesFr: string;
  baseNotesEn: string;
  /** B2B partner-ready: replace `bottleAsset` with an official HD partner packshot in 1 line. */
  bottleAsset: string;
  backdropAsset: string;
  accentHex: string;
  radialGradient: string;
  glowColor: string;
  ingredients: ShowcaseIngredientConfig[];
}

export interface DropdownHouseItem {
  name: string;
  slug: string;
  refs: string;
}

/** Graceful offline/build fallback for the navbar Discover dropdown when catalog-api is unreachable. */
export const DEFAULT_DROPDOWN_HOUSES: DropdownHouseItem[] = [
  { name: "Lattafa Perfumes", slug: "lattafa-perfumes", refs: "388" },
  { name: "Armaf", slug: "armaf", refs: "402" },
  { name: "Afnan", slug: "afnan", refs: "137" },
  { name: "Rasasi", slug: "rasasi", refs: "525" },
  { name: "Paris Corner", slug: "paris-corner", refs: "200" },
  { name: "French Avenue", slug: "french-avenue", refs: "90+" },
];

export const SHOWCASE_SIGNATURES: ShowcaseSignature[] = [
  {
    id: "75805",
    name: "Khamrah",
    shortName: "Khamrah",
    watermark: "KHAMRAH",
    house: "Lattafa Perfumes",
    houseSlug: "lattafa-perfumes",
    family: "gourmand",
    familyLabelFr: "Gourmand & Épices",
    familyLabelEn: "Gourmand & Spices",
    concentration: "Eau de Parfum",
    taglineFr:
      "Cannelle chaleureuse, dattes confites, praline fondante et vanille ambrée — l'icône absolue de Dubaï.",
    taglineEn:
      "Warm cinnamon, candied dates, melted praline, and ambered vanilla — Dubai's modern gourmand icon.",
    rating: "4.21",
    longevity: "3.9/5",
    sillage: "2.7/4",
    topNotesFr: "Cannelle • Muscade • Bergamote",
    topNotesEn: "Cinnamon • Nutmeg • Bergamot",
    heartNotesFr: "Dattes • Praline • Tubéreuse",
    heartNotesEn: "Dates • Praline • Tuberose",
    baseNotesFr: "Vanille • Fève Tonka • Bois Ambré",
    baseNotesEn: "Vanilla • Tonka Bean • Amberwood",
    bottleAsset: getBottleAssetPath("gourmand"),
    backdropAsset: "/brand/family-gourmand.webp",
    accentHex: "#F59E0B",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(168, 42, 24, 0.72) 0%, rgba(74, 16, 14, 0.88) 46%, rgba(10, 7, 11, 0.98) 100%)",
    glowColor: "rgba(245, 158, 11, 0.42)",
    ingredients: [
      { src: "/ingredients/cinnamon.webp", labelFr: "Cannelle", labelEn: "Cinnamon", top: "68%", left: "12%", sizePx: 92, depth: "front", floatVariant: "a", rotateDeg: -14 },
      { src: "/ingredients/praline.webp", labelFr: "Praline", labelEn: "Praline", top: "14%", left: "72%", sizePx: 82, depth: "mid", floatVariant: "b", rotateDeg: 12 },
      { src: "/ingredients/dates.webp", labelFr: "Dattes Confites", labelEn: "Candied Dates", top: "74%", left: "74%", sizePx: 78, depth: "mid", floatVariant: "a", rotateDeg: 8 },
      { src: "/ingredients/vanilla.webp", labelFr: "Vanille Bourbon", labelEn: "Bourbon Vanilla", top: "16%", left: "16%", sizePx: 66, depth: "back", floatVariant: "b", rotateDeg: -18 },
    ],
  },
  {
    id: "64948",
    name: "Bade'e Al Oud — Oud for Glory",
    shortName: "Oud for Glory",
    watermark: "OUD ROYAL",
    house: "Lattafa Perfumes",
    houseSlug: "lattafa-perfumes",
    family: "amber_oriental",
    familyLabelFr: "Ambré & Bois d'Oud",
    familyLabelEn: "Amber & Agarwood",
    concentration: "Eau de Parfum",
    taglineFr:
      "Safran incandescent, bois d'agar fumé, lavande et patchouli profond : la signature majestueuse des soirées orientales.",
    taglineEn:
      "Glowing saffron, smoky agarwood, lavender, and deep patchouli: the regal signature of Arabian evenings.",
    rating: "4.05",
    longevity: "3.8/5",
    sillage: "2.6/4",
    topNotesFr: "Safran • Noix de Muscade • Lavande",
    topNotesEn: "Saffron • Nutmeg • Lavender",
    heartNotesFr: "Bois d'Oud • Patchouli",
    heartNotesEn: "Agarwood (Oud) • Patchouli",
    baseNotesFr: "Bois d'Oud • Patchouli • Musc",
    baseNotesEn: "Agarwood (Oud) • Patchouli • Musk",
    bottleAsset: getBottleAssetPath("amber_oriental"),
    backdropAsset: "/brand/family-amber-oriental.webp",
    accentHex: "#FBBF24",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(154, 96, 18, 0.56) 0%, rgba(36, 22, 10, 0.90) 48%, rgba(7, 6, 10, 0.98) 100%)",
    glowColor: "rgba(251, 191, 36, 0.44)",
    ingredients: [
      { src: "/ingredients/oud.webp", labelFr: "Bois d'Oud", labelEn: "Agarwood (Oud)", top: "66%", left: "10%", sizePx: 94, depth: "front", floatVariant: "a", rotateDeg: -10 },
      { src: "/ingredients/saffron.webp", labelFr: "Safran", labelEn: "Saffron", top: "14%", left: "70%", sizePx: 84, depth: "mid", floatVariant: "b", rotateDeg: 15 },
      { src: "/ingredients/vetiver.webp", labelFr: "Patchouli & Boisé", labelEn: "Patchouli & Earthy Woods", top: "73%", left: "73%", sizePx: 78, depth: "mid", floatVariant: "a", rotateDeg: -6 },
      { src: "/ingredients/lavender.webp", labelFr: "Lavande", labelEn: "Lavender", top: "17%", left: "16%", sizePx: 68, depth: "back", floatVariant: "b", rotateDeg: 12 },
    ],
  },
  {
    id: "88175",
    name: "Khamrah Qahwa",
    shortName: "Khamrah Qahwa",
    watermark: "QAHWA",
    house: "Lattafa Perfumes",
    houseSlug: "lattafa-perfumes",
    family: "gourmand",
    familyLabelFr: "Café Épicé & Vanille",
    familyLabelEn: "Spiced Coffee & Vanilla",
    concentration: "Eau de Parfum",
    taglineFr:
      "Café arabe torréfié, cardamome verte, cannelle, praline et benjoin — une intensité nocturne captivante.",
    taglineEn:
      "Roasted Arabian coffee, green cardamom, cinnamon, praline, and benzoin — captivating nocturnal intensity.",
    rating: "4.34",
    longevity: "4.0/5",
    sillage: "2.9/4",
    topNotesFr: "Cannelle • Cardamome • Gingembre",
    topNotesEn: "Cinnamon • Cardamom • Ginger",
    heartNotesFr: "Praline • Fruits Confits • Fleurs Blanches",
    heartNotesEn: "Praline • Candied Fruits • White Flowers",
    baseNotesFr: "Café Torréfié • Vanille • Fève Tonka • Benjoin",
    baseNotesEn: "Roasted Coffee • Vanilla • Tonka Bean • Benzoin",
    bottleAsset: getBottleAssetPath("gourmand"),
    backdropAsset: "/brand/family-gourmand.webp",
    accentHex: "#D97706",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(120, 53, 15, 0.72) 0%, rgba(42, 18, 9, 0.90) 48%, rgba(8, 6, 10, 0.98) 100%)",
    glowColor: "rgba(217, 119, 6, 0.44)",
    ingredients: [
      { src: "/ingredients/coffee.webp", labelFr: "Café Torréfié", labelEn: "Roasted Coffee", top: "68%", left: "12%", sizePx: 92, depth: "front", floatVariant: "a", rotateDeg: -10 },
      { src: "/ingredients/cardamom.webp", labelFr: "Cardamome", labelEn: "Cardamom", top: "14%", left: "72%", sizePx: 80, depth: "mid", floatVariant: "b", rotateDeg: 14 },
      { src: "/ingredients/praline.webp", labelFr: "Praline", labelEn: "Praline", top: "74%", left: "73%", sizePx: 78, depth: "mid", floatVariant: "a", rotateDeg: 8 },
      { src: "/ingredients/cinnamon.webp", labelFr: "Cannelle", labelEn: "Cinnamon", top: "18%", left: "16%", sizePx: 66, depth: "back", floatVariant: "b", rotateDeg: -16 },
    ],
  },
  {
    id: "94713",
    name: "Liquid Brun",
    shortName: "Liquid Brun",
    watermark: "VANILLE OR",
    house: "French Avenue",
    houseSlug: "french-avenue",
    family: "amber_oriental",
    familyLabelFr: "Vanille Bourbon & Épices",
    familyLabelEn: "Bourbon Vanilla & Spice",
    concentration: "Eau de Parfum",
    taglineFr:
      "Fleur d'oranger lumineuse, cannelle dorée, vanille Bourbon, praline et bois de gaïac — l'alternative culte d'Althaïr.",
    taglineEn:
      "Luminous orange blossom, golden cinnamon, Bourbon vanilla, praline, and guaiac wood — the iconic Althaïr match.",
    rating: "4.43",
    longevity: "3.9/5",
    sillage: "2.7/4",
    topNotesFr: "Cannelle • Fleur d'Oranger • Cardamome • Bergamote",
    topNotesEn: "Cinnamon • Orange Blossom • Cardamom • Bergamot",
    heartNotesFr: "Vanille Bourbon • Élémi",
    heartNotesEn: "Bourbon Vanilla • Elemi",
    baseNotesFr: "Praline • Ambroxan • Musc • Bois de Gaïac",
    baseNotesEn: "Praline • Ambroxan • Musk • Guaiac Wood",
    bottleAsset: getBottleAssetPath("amber_oriental"),
    backdropAsset: "/brand/family-amber-oriental.webp",
    accentHex: "#F59E0B",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(180, 108, 28, 0.58) 0%, rgba(48, 24, 12, 0.90) 48%, rgba(9, 7, 10, 0.98) 100%)",
    glowColor: "rgba(245, 158, 11, 0.44)",
    ingredients: [
      { src: "/ingredients/vanilla.webp", labelFr: "Vanille Bourbon", labelEn: "Bourbon Vanilla", top: "68%", left: "12%", sizePx: 92, depth: "front", floatVariant: "a", rotateDeg: -12 },
      { src: "/ingredients/orange-blossom.webp", labelFr: "Fleur d'Oranger", labelEn: "Orange Blossom", top: "14%", left: "72%", sizePx: 84, depth: "mid", floatVariant: "b", rotateDeg: 10 },
      { src: "/ingredients/praline.webp", labelFr: "Praline", labelEn: "Praline", top: "74%", left: "73%", sizePx: 76, depth: "mid", floatVariant: "a", rotateDeg: -8 },
      { src: "/ingredients/cinnamon.webp", labelFr: "Cannelle", labelEn: "Cinnamon", top: "17%", left: "16%", sizePx: 66, depth: "back", floatVariant: "b", rotateDeg: 14 },
    ],
  },
  {
    id: "65414",
    name: "9pm",
    shortName: "Afnan 9pm",
    watermark: "NIGHT OUT",
    house: "Afnan",
    houseSlug: "afnan",
    family: "woody_spicy",
    familyLabelFr: "Boisé Épicé & Nuit",
    familyLabelEn: "Woody Spicy Night",
    concentration: "Eau de Parfum",
    taglineFr:
      "Pomme croquante, cannelle nocturne, fleur d'oranger, fève tonka et ambre velouté — taillé pour la nuit.",
    taglineEn:
      "Crisp apple, nocturnal cinnamon, orange blossom, tonka bean, and velvety amber — built for the night.",
    rating: "4.33",
    longevity: "3.8/5",
    sillage: "2.7/4",
    topNotesFr: "Pomme • Cannelle • Lavande • Bergamote",
    topNotesEn: "Apple • Cinnamon • Lavender • Bergamot",
    heartNotesFr: "Fleur d'Oranger • Muguet",
    heartNotesEn: "Orange Blossom • Lily-of-the-Valley",
    baseNotesFr: "Vanille • Fève Tonka • Ambre • Patchouli",
    baseNotesEn: "Vanilla • Tonka Bean • Amber • Patchouli",
    bottleAsset: getBottleAssetPath("woody_spicy"),
    backdropAsset: "/brand/family-woody-spicy.webp",
    accentHex: "#FB923C",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(136, 56, 22, 0.58) 0%, rgba(28, 17, 22, 0.90) 48%, rgba(8, 7, 13, 0.98) 100%)",
    glowColor: "rgba(251, 146, 60, 0.40)",
    ingredients: [
      { src: "/ingredients/apple.webp", labelFr: "Pomme Croquante", labelEn: "Crisp Apple", top: "68%", left: "12%", sizePx: 92, depth: "front", floatVariant: "a", rotateDeg: -10 },
      { src: "/ingredients/orange-blossom.webp", labelFr: "Fleur d'Oranger", labelEn: "Orange Blossom", top: "14%", left: "72%", sizePx: 82, depth: "mid", floatVariant: "b", rotateDeg: 14 },
      { src: "/ingredients/cinnamon.webp", labelFr: "Cannelle", labelEn: "Cinnamon", top: "74%", left: "72%", sizePx: 78, depth: "mid", floatVariant: "a", rotateDeg: 12 },
      { src: "/ingredients/lavender.webp", labelFr: "Lavande", labelEn: "Lavender", top: "16%", left: "16%", sizePx: 66, depth: "back", floatVariant: "b", rotateDeg: -14 },
    ],
  },
  {
    id: "76880",
    name: "Yara",
    shortName: "Lattafa Yara",
    watermark: "VELOURS",
    house: "Lattafa Perfumes",
    houseSlug: "lattafa-perfumes",
    family: "floral_powdery",
    familyLabelFr: "Floral Poudré & Vanille",
    familyLabelEn: "Floral Powdery & Vanilla",
    concentration: "Eau de Parfum",
    taglineFr:
      "Orchidée soyeuse, accord tropical lacté, héliotrope poudré, vanille et bois de santal crémeux.",
    taglineEn:
      "Silky orchid, creamy tropical gourmand, powdery heliotrope, vanilla, and smooth sandalwood.",
    rating: "3.94",
    longevity: "3.0/5",
    sillage: "2.0/4",
    topNotesFr: "Orchidée • Héliotrope • Mandarine",
    topNotesEn: "Orchid • Heliotrope • Tangerine",
    heartNotesFr: "Accord Gourmand • Fruits Tropicaux",
    heartNotesEn: "Gourmand Accord • Tropical Fruits",
    baseNotesFr: "Vanille • Musc Blanc • Bois de Santal",
    baseNotesEn: "Vanilla • White Musk • Sandalwood",
    bottleAsset: getBottleAssetPath("floral_powdery"),
    backdropAsset: "/brand/family-floral-powdery.webp",
    accentHex: "#F472B6",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(146, 28, 86, 0.56) 0%, rgba(44, 14, 34, 0.90) 48%, rgba(10, 7, 13, 0.98) 100%)",
    glowColor: "rgba(244, 114, 182, 0.36)",
    ingredients: [
      { src: "/ingredients/coconut.webp", labelFr: "Accord Lacté & Coco", labelEn: "Creamy Coconut", top: "68%", left: "11%", sizePx: 90, depth: "front", floatVariant: "a", rotateDeg: -10 },
      { src: "/ingredients/rose.webp", labelFr: "Fleurs Veloutées", labelEn: "Velvety Florals", top: "14%", left: "72%", sizePx: 82, depth: "mid", floatVariant: "b", rotateDeg: 14 },
      { src: "/ingredients/vanilla.webp", labelFr: "Vanille", labelEn: "Vanilla", top: "74%", left: "72%", sizePx: 74, depth: "mid", floatVariant: "a", rotateDeg: -6 },
      { src: "/ingredients/sandalwood.webp", labelFr: "Bois de Santal", labelEn: "Sandalwood", top: "17%", left: "16%", sizePx: 62, depth: "back", floatVariant: "b", rotateDeg: 8 },
    ],
  },
  {
    id: "34696",
    name: "Club de Nuit Intense Man",
    shortName: "Club de Nuit",
    watermark: "INTENSE",
    house: "Armaf",
    houseSlug: "armaf",
    family: "fresh_citrus",
    familyLabelFr: "Frais Hespéridé & Boisé",
    familyLabelEn: "Fresh Citrus & Smoky",
    concentration: "EDP Intense",
    taglineFr:
      "Citron vif, ananas fumé, bergamote, bouleau sec et ambre gris — la référence internationale au sillage redoutable.",
    taglineEn:
      "Zesty lemon, smoky pineapple, bergamot, dry birch, and ambergris — the global benchmark with unmistakable projection.",
    rating: "4.07",
    longevity: "3.8/5",
    sillage: "2.7/4",
    topNotesFr: "Citron • Ananas • Bergamote • Cassis • Pomme",
    topNotesEn: "Lemon • Pineapple • Bergamot • Black Currant • Apple",
    heartNotesFr: "Bouleau Fumé • Jasmin • Rose",
    heartNotesEn: "Smoky Birch • Jasmine • Rose",
    baseNotesFr: "Musc • Ambre Gris • Patchouli • Vanille",
    baseNotesEn: "Musk • Ambergris • Patchouli • Vanilla",
    bottleAsset: getBottleAssetPath("fresh_citrus"),
    backdropAsset: "/brand/family-fresh-citrus.webp",
    accentHex: "#38BDF8",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(14, 96, 138, 0.56) 0%, rgba(12, 26, 44, 0.90) 48%, rgba(7, 9, 15, 0.98) 100%)",
    glowColor: "rgba(56, 189, 248, 0.36)",
    ingredients: [
      { src: "/ingredients/pineapple.webp", labelFr: "Ananas Fumé", labelEn: "Smoky Pineapple", top: "67%", left: "11%", sizePx: 92, depth: "front", floatVariant: "a", rotateDeg: -12 },
      { src: "/ingredients/lemon.webp", labelFr: "Citron d'Amalfi", labelEn: "Amalfi Lemon", top: "14%", left: "72%", sizePx: 82, depth: "mid", floatVariant: "b", rotateDeg: 10 },
      { src: "/ingredients/cedar.webp", labelFr: "Bois Fumé", labelEn: "Smoky Woods", top: "74%", left: "73%", sizePx: 74, depth: "mid", floatVariant: "a", rotateDeg: 6 },
      { src: "/ingredients/bergamot.webp", labelFr: "Bergamote", labelEn: "Bergamot", top: "18%", left: "16%", sizePx: 62, depth: "back", floatVariant: "b", rotateDeg: -14 },
    ],
  },
];
