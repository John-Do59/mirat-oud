"use client";

import React, { useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Sparkles,
  Star,
  Wind,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { OlfactoryFamily } from "@/lib/types";

interface OrbitIngredient {
  src: string;
  labelFr: string;
  labelEn: string;
  /** Percentage positions on the central 2.5D stage */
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
  /**
   * Asset paths — B2B sponsor-ready: swap `bottleAsset` with an official partner
   * packshot PNG/WebP without changing a single line of UI logic.
   */
  bottleAsset: string;
  backdropAsset: string;
  accentHex: string;
  radialGradient: string;
  glowColor: string;
  ingredients: OrbitIngredient[];
}

const SHOWCASE_SIGNATURES: ShowcaseSignature[] = [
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
    bottleAsset: "/bottles/gourmand.webp",
    backdropAsset: "/brand/family-gourmand.webp",
    accentHex: "#F59E0B",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(168, 42, 24, 0.72) 0%, rgba(74, 16, 14, 0.88) 46%, rgba(10, 7, 11, 0.98) 100%)",
    glowColor: "rgba(245, 158, 11, 0.42)",
    ingredients: [
      {
        src: "/ingredients/cinnamon.webp",
        labelFr: "Cannelle",
        labelEn: "Cinnamon",
        top: "68%",
        left: "12%",
        sizePx: 92,
        depth: "front",
        floatVariant: "a",
        rotateDeg: -14,
      },
      {
        src: "/ingredients/praline.webp",
        labelFr: "Praline",
        labelEn: "Praline",
        top: "14%",
        left: "72%",
        sizePx: 82,
        depth: "mid",
        floatVariant: "b",
        rotateDeg: 12,
      },
      {
        src: "/ingredients/dates.webp",
        labelFr: "Dattes Confites",
        labelEn: "Candied Dates",
        top: "74%",
        left: "74%",
        sizePx: 78,
        depth: "mid",
        floatVariant: "a",
        rotateDeg: 8,
      },
      {
        src: "/ingredients/vanilla.webp",
        labelFr: "Vanille Bourbon",
        labelEn: "Bourbon Vanilla",
        top: "16%",
        left: "16%",
        sizePx: 66,
        depth: "back",
        floatVariant: "b",
        rotateDeg: -18,
      },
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
    bottleAsset: "/bottles/amber_oriental.webp",
    backdropAsset: "/brand/family-amber-oriental.webp",
    accentHex: "#FBBF24",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(154, 96, 18, 0.56) 0%, rgba(36, 22, 10, 0.90) 48%, rgba(7, 6, 10, 0.98) 100%)",
    glowColor: "rgba(251, 191, 36, 0.44)",
    ingredients: [
      {
        src: "/ingredients/oud.webp",
        labelFr: "Bois d'Oud",
        labelEn: "Agarwood (Oud)",
        top: "66%",
        left: "10%",
        sizePx: 94,
        depth: "front",
        floatVariant: "a",
        rotateDeg: -10,
      },
      {
        src: "/ingredients/saffron.webp",
        labelFr: "Safran",
        labelEn: "Saffron",
        top: "14%",
        left: "70%",
        sizePx: 84,
        depth: "mid",
        floatVariant: "b",
        rotateDeg: 15,
      },
      {
        src: "/ingredients/vetiver.webp",
        labelFr: "Patchouli & Boisé",
        labelEn: "Patchouli & Earthy Woods",
        top: "73%",
        left: "73%",
        sizePx: 78,
        depth: "mid",
        floatVariant: "a",
        rotateDeg: -6,
      },
      {
        src: "/ingredients/lavender.webp",
        labelFr: "Lavande",
        labelEn: "Lavender",
        top: "17%",
        left: "16%",
        sizePx: 68,
        depth: "back",
        floatVariant: "b",
        rotateDeg: 12,
      },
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
    bottleAsset: "/bottles/gourmand.webp",
    backdropAsset: "/brand/family-gourmand.webp",
    accentHex: "#D97706",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(120, 53, 15, 0.72) 0%, rgba(42, 18, 9, 0.90) 48%, rgba(8, 6, 10, 0.98) 100%)",
    glowColor: "rgba(217, 119, 6, 0.44)",
    ingredients: [
      {
        src: "/ingredients/coffee.webp",
        labelFr: "Café Torréfié",
        labelEn: "Roasted Coffee",
        top: "68%",
        left: "12%",
        sizePx: 92,
        depth: "front",
        floatVariant: "a",
        rotateDeg: -10,
      },
      {
        src: "/ingredients/cardamom.webp",
        labelFr: "Cardamome",
        labelEn: "Cardamom",
        top: "14%",
        left: "72%",
        sizePx: 80,
        depth: "mid",
        floatVariant: "b",
        rotateDeg: 14,
      },
      {
        src: "/ingredients/praline.webp",
        labelFr: "Praline",
        labelEn: "Praline",
        top: "74%",
        left: "73%",
        sizePx: 78,
        depth: "mid",
        floatVariant: "a",
        rotateDeg: 8,
      },
      {
        src: "/ingredients/cinnamon.webp",
        labelFr: "Cannelle",
        labelEn: "Cinnamon",
        top: "18%",
        left: "16%",
        sizePx: 66,
        depth: "back",
        floatVariant: "b",
        rotateDeg: -16,
      },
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
    bottleAsset: "/bottles/amber_oriental.webp",
    backdropAsset: "/brand/family-amber-oriental.webp",
    accentHex: "#F59E0B",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(180, 108, 28, 0.58) 0%, rgba(48, 24, 12, 0.90) 48%, rgba(9, 7, 10, 0.98) 100%)",
    glowColor: "rgba(245, 158, 11, 0.44)",
    ingredients: [
      {
        src: "/ingredients/vanilla.webp",
        labelFr: "Vanille Bourbon",
        labelEn: "Bourbon Vanilla",
        top: "68%",
        left: "12%",
        sizePx: 92,
        depth: "front",
        floatVariant: "a",
        rotateDeg: -12,
      },
      {
        src: "/ingredients/orange-blossom.webp",
        labelFr: "Fleur d'Oranger",
        labelEn: "Orange Blossom",
        top: "14%",
        left: "72%",
        sizePx: 84,
        depth: "mid",
        floatVariant: "b",
        rotateDeg: 10,
      },
      {
        src: "/ingredients/praline.webp",
        labelFr: "Praline",
        labelEn: "Praline",
        top: "74%",
        left: "73%",
        sizePx: 76,
        depth: "mid",
        floatVariant: "a",
        rotateDeg: -8,
      },
      {
        src: "/ingredients/cinnamon.webp",
        labelFr: "Cannelle",
        labelEn: "Cinnamon",
        top: "17%",
        left: "16%",
        sizePx: 66,
        depth: "back",
        floatVariant: "b",
        rotateDeg: 14,
      },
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
    bottleAsset: "/bottles/woody_spicy.webp",
    backdropAsset: "/brand/family-woody-spicy.webp",
    accentHex: "#FB923C",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(136, 56, 22, 0.58) 0%, rgba(28, 17, 22, 0.90) 48%, rgba(8, 7, 13, 0.98) 100%)",
    glowColor: "rgba(251, 146, 60, 0.40)",
    ingredients: [
      {
        src: "/ingredients/apple.webp",
        labelFr: "Pomme Croquante",
        labelEn: "Crisp Apple",
        top: "68%",
        left: "12%",
        sizePx: 92,
        depth: "front",
        floatVariant: "a",
        rotateDeg: -10,
      },
      {
        src: "/ingredients/orange-blossom.webp",
        labelFr: "Fleur d'Oranger",
        labelEn: "Orange Blossom",
        top: "14%",
        left: "72%",
        sizePx: 82,
        depth: "mid",
        floatVariant: "b",
        rotateDeg: 14,
      },
      {
        src: "/ingredients/cinnamon.webp",
        labelFr: "Cannelle",
        labelEn: "Cinnamon",
        top: "74%",
        left: "72%",
        sizePx: 78,
        depth: "mid",
        floatVariant: "a",
        rotateDeg: 12,
      },
      {
        src: "/ingredients/lavender.webp",
        labelFr: "Lavande",
        labelEn: "Lavender",
        top: "16%",
        left: "16%",
        sizePx: 66,
        depth: "back",
        floatVariant: "b",
        rotateDeg: -14,
      },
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
    bottleAsset: "/bottles/floral_powdery.webp",
    backdropAsset: "/brand/family-floral-powdery.webp",
    accentHex: "#F472B6",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(146, 28, 86, 0.56) 0%, rgba(44, 14, 34, 0.90) 48%, rgba(10, 7, 13, 0.98) 100%)",
    glowColor: "rgba(244, 114, 182, 0.36)",
    ingredients: [
      {
        src: "/ingredients/coconut.webp",
        labelFr: "Accord Lacté & Coco",
        labelEn: "Creamy Coconut",
        top: "68%",
        left: "11%",
        sizePx: 90,
        depth: "front",
        floatVariant: "a",
        rotateDeg: -10,
      },
      {
        src: "/ingredients/rose.webp",
        labelFr: "Fleurs Veloutées",
        labelEn: "Velvety Florals",
        top: "14%",
        left: "72%",
        sizePx: 82,
        depth: "mid",
        floatVariant: "b",
        rotateDeg: 14,
      },
      {
        src: "/ingredients/vanilla.webp",
        labelFr: "Vanille",
        labelEn: "Vanilla",
        top: "74%",
        left: "72%",
        sizePx: 74,
        depth: "mid",
        floatVariant: "a",
        rotateDeg: -6,
      },
      {
        src: "/ingredients/sandalwood.webp",
        labelFr: "Bois de Santal",
        labelEn: "Sandalwood",
        top: "17%",
        left: "16%",
        sizePx: 62,
        depth: "back",
        floatVariant: "b",
        rotateDeg: 8,
      },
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
    bottleAsset: "/bottles/fresh_citrus.webp",
    backdropAsset: "/brand/family-fresh-citrus.webp",
    accentHex: "#38BDF8",
    radialGradient:
      "radial-gradient(ellipse 75% 75% at 52% 48%, rgba(14, 96, 138, 0.56) 0%, rgba(12, 26, 44, 0.90) 48%, rgba(7, 9, 15, 0.98) 100%)",
    glowColor: "rgba(56, 189, 248, 0.36)",
    ingredients: [
      {
        src: "/ingredients/pineapple.webp",
        labelFr: "Ananas Fumé",
        labelEn: "Smoky Pineapple",
        top: "67%",
        left: "11%",
        sizePx: 92,
        depth: "front",
        floatVariant: "a",
        rotateDeg: -12,
      },
      {
        src: "/ingredients/lemon.webp",
        labelFr: "Citron d'Amalfi",
        labelEn: "Amalfi Lemon",
        top: "14%",
        left: "72%",
        sizePx: 82,
        depth: "mid",
        floatVariant: "b",
        rotateDeg: 10,
      },
      {
        src: "/ingredients/cedar.webp",
        labelFr: "Bois Fumé",
        labelEn: "Smoky Woods",
        top: "74%",
        left: "73%",
        sizePx: 74,
        depth: "mid",
        floatVariant: "a",
        rotateDeg: 6,
      },
      {
        src: "/ingredients/bergamot.webp",
        labelFr: "Bergamote",
        labelEn: "Bergamot",
        top: "18%",
        left: "16%",
        sizePx: 62,
        depth: "back",
        floatVariant: "b",
        rotateDeg: -14,
      },
    ],
  },
];

interface CinematicFragranceShowcaseProps {
  locale: AppLocale;
  onActiveFamilyChange?: (family: OlfactoryFamily) => void;
}

const STAGE_EASE = [0.22, 1, 0.36, 1] as const;

export function CinematicFragranceShowcase({
  locale,
  onActiveFamilyChange,
}: CinematicFragranceShowcaseProps) {
  const isEn = locale === "en";
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const active = SHOWCASE_SIGNATURES[activeIndex];

  // Pointer-driven 2.5D parallax motion values (zero React re-renders!)
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 110, damping: 20, mass: 0.6 });
  const smoothY = useSpring(pointerY, { stiffness: 110, damping: 20, mass: 0.6 });

  const bottleX = useTransform(smoothX, [-1, 1], [-14, 14]);
  const bottleY = useTransform(smoothY, [-1, 1], [-10, 10]);
  const bottleRotateY = useTransform(smoothX, [-1, 1], [-7, 7]);
  const bottleRotateX = useTransform(smoothY, [-1, 1], [5, -5]);

  const frontIngX = useTransform(smoothX, [-1, 1], [-34, 34]);
  const frontIngY = useTransform(smoothY, [-1, 1], [-24, 24]);

  const midIngX = useTransform(smoothX, [-1, 1], [-20, 20]);
  const midIngY = useTransform(smoothY, [-1, 1], [-14, 14]);

  const backIngX = useTransform(smoothX, [-1, 1], [14, -14]);
  const backIngY = useTransform(smoothY, [-1, 1], [10, -10]);

  const watermarkX = useTransform(smoothX, [-1, 1], [12, -12]);

  function selectIndex(idx: number) {
    const normalized = (idx + SHOWCASE_SIGNATURES.length) % SHOWCASE_SIGNATURES.length;
    setActiveIndex(normalized);
    onActiveFamilyChange?.(SHOWCASE_SIGNATURES[normalized].family);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (prefersReducedMotion || event.pointerType === "touch") return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    pointerX.set(Math.max(-1, Math.min(1, nx)));
    pointerY.set(Math.max(-1, Math.min(1, ny)));
  }

  function handlePointerLeave() {
    pointerX.set(0);
    pointerY.set(0);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      selectIndex(activeIndex + 1);
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      selectIndex(activeIndex - 1);
    }
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    touchStartXRef.current = event.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    if (touchStartXRef.current === null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) > 48) {
      selectIndex(delta < 0 ? activeIndex + 1 : activeIndex - 1);
    }
  }

  return (
    <section
      aria-label={isEn ? "Oriental Signatures Showcase" : "Vitrine des Signatures Orientales"}
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14"
    >
      <div
        ref={stageRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="neo-visual-card relative overflow-hidden rounded-[28px] sm:rounded-[36px] border border-amber-300/25 bg-[#07060a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/75"
      >
        {/* 1. Morphing Atmospheric Backdrop (Chiaroscuro Macro + Chromatic Radial Wash) */}
        <AnimatePresence mode="sync">
          <motion.div
            key={`bg-${active.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.65, ease: "easeOut" }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.backdropAsset}
              alt=""
              loading="lazy"
              className="css-scroll-parallax h-full w-full object-cover object-center opacity-32 scale-105"
            />
            <div className="absolute inset-0" style={{ background: active.radialGradient }} />
            <div
              className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[95px] opacity-55"
              style={{ backgroundColor: active.glowColor }}
            />
          </motion.div>
        </AnimatePresence>

        {/* Giant Editorial Watermark Typography Behind the Bottle */}
        <motion.div
          aria-hidden="true"
          style={prefersReducedMotion ? undefined : { x: watermarkX }}
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center overflow-hidden select-none"
        >
          <AnimatePresence mode="wait">
            <motion.span
              key={`wm-${active.id}`}
              initial={prefersReducedMotion ? { opacity: 0.08 } : { opacity: 0, y: 24 }}
              animate={{ opacity: 0.075, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -20 }}
              transition={{ duration: 0.5, ease: STAGE_EASE }}
              className="font-display whitespace-nowrap text-[84px] sm:text-[138px] lg:text-[184px] font-semibold tracking-[0.12em] text-white"
            >
              {active.watermark}
            </motion.span>
          </AnimatePresence>
        </motion.div>

        {/* Subtle Luxury Vignette Frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060509]/90 via-transparent to-[#060509]/45"
        />

        {/* Top Bar Inside Stage */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-6 pt-6 sm:px-9 sm:pt-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-black/45 px-3.5 py-1.5 backdrop-blur-xl">
            <Sparkles aria-hidden={true} className="h-3.5 w-3.5 text-amber-300" />
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-200">
              {isEn ? "Oriental Signatures" : "Signatures Orientales"}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-300/90 tabular-nums">
            <span className="hidden sm:inline text-slate-400">
              {isEn ? "Switch signature" : "Changer de signature"}
            </span>
            <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-1 font-semibold text-amber-200 backdrop-blur-md">
              0{activeIndex + 1} / 0{SHOWCASE_SIGNATURES.length}
            </span>
          </div>
        </div>

        {/* Main 3-Column Cinematic Grid */}
        <div className="relative z-20 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 px-6 pb-7 pt-4 sm:px-9 sm:pb-9 lg:min-h-[540px]">
          {/* LEFT COLUMN: Editorial Fragrance Identity + AI Scores + CTA + Pyramid */}
          <div className="lg:col-span-4 order-2 lg:order-1 flex flex-col justify-between space-y-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={`info-${active.id}`}
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
                transition={{ duration: 0.42, ease: STAGE_EASE }}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/maisons/${active.houseSlug}`}
                    className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300 hover:text-amber-200 transition-colors"
                  >
                    {active.house}
                  </Link>
                  <span className="text-white/25">•</span>
                  <span className="rounded-full border border-white/18 bg-white/[0.07] px-2.5 py-0.5 text-[10px] font-medium text-slate-200 backdrop-blur-md">
                    {active.concentration}
                  </span>
                </div>

                <h2 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-medium leading-[1.06] text-white drop-shadow-[0_6px_22px_rgba(0,0,0,0.75)]">
                  {active.name}
                </h2>

                <p className="text-xs sm:text-sm leading-relaxed text-slate-200/90 max-w-md">
                  {isEn ? active.taglineEn : active.taglineFr}
                </p>

                {/* Verified Metrics Strip */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1 tabular-nums text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/14 bg-black/45 px-3 py-1.5 text-slate-100 backdrop-blur-md">
                    <Star aria-hidden={true} className="h-3.5 w-3.5 text-amber-400" />
                    <strong className="text-white">{active.rating}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/14 bg-black/45 px-3 py-1.5 text-slate-100 backdrop-blur-md">
                    <Clock aria-hidden={true} className="h-3.5 w-3.5 text-amber-300" />
                    <span>{isEn ? "Longevity" : "Tenue"}</span>
                    <strong className="text-white">{active.longevity}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/14 bg-black/45 px-3 py-1.5 text-slate-100 backdrop-blur-md">
                    <Wind aria-hidden={true} className="h-3.5 w-3.5 text-sky-300" />
                    <span>Sillage</span>
                    <strong className="text-white">{active.sillage}</strong>
                  </span>
                </div>

                {/* Primary Illuminated CTA */}
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/parfum/${active.id}`}
                    className="luxury-btn-feedback inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 px-5 py-2.5 text-xs sm:text-sm font-semibold text-slate-950 shadow-[0_0_32px_-4px_rgba(245,158,11,0.7)] hover:from-amber-200 hover:to-amber-400"
                  >
                    {isEn ? "Explore & find alternatives" : "Analyser & trouver les dupes"}
                    <ArrowRight aria-hidden={true} className="h-4 w-4" />
                  </Link>
                </div>

                {/* Compact Pyramid Strip (Bottom-left inspired by captures) */}
                <div className="mt-4 rounded-2xl border border-white/12 bg-black/45 p-3.5 backdrop-blur-xl space-y-1.5 text-[11px]">
                  <p className="text-slate-300">
                    <span className="font-semibold uppercase tracking-[0.14em] text-amber-300/95 mr-1.5">
                      {isEn ? "Top:" : "Tête :"}
                    </span>
                    {isEn ? active.topNotesEn : active.topNotesFr}
                  </p>
                  <p className="text-slate-300">
                    <span className="font-semibold uppercase tracking-[0.14em] text-amber-300/95 mr-1.5">
                      {isEn ? "Heart:" : "Cœur :"}
                    </span>
                    {isEn ? active.heartNotesEn : active.heartNotesFr}
                  </p>
                  <p className="text-slate-300">
                    <span className="font-semibold uppercase tracking-[0.14em] text-amber-300/95 mr-1.5">
                      {isEn ? "Base:" : "Fond :"}
                    </span>
                    {isEn ? active.baseNotesEn : active.baseNotesFr}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* CENTER COLUMN: 2.5D Levitating Flacon + 3-Depth Orbiting RGBA Ingredients */}
          <div className="lg:col-span-5 order-1 lg:order-2 relative flex items-center justify-center min-h-[340px] sm:min-h-[430px] lg:min-h-[480px] select-none">
            {/* Orbiting Raw Ingredients (Back / Mid / Front Depth-of-Field Planes) */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`ing-${active.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.35 }}
                className="pointer-events-none absolute inset-0"
              >
                {active.ingredients.map((ing, idx) => {
                  const planeX =
                    ing.depth === "front" ? frontIngX : ing.depth === "mid" ? midIngX : backIngX;
                  const planeY =
                    ing.depth === "front" ? frontIngY : ing.depth === "mid" ? midIngY : backIngY;
                  const zIndex = ing.depth === "front" ? 30 : ing.depth === "mid" ? 15 : 5;
                  const depthStyle: React.CSSProperties = {
                    top: ing.top,
                    left: ing.left,
                    zIndex,
                    filter:
                      ing.depth === "front"
                        ? "blur(0.7px) drop-shadow(0 18px 24px rgba(0,0,0,0.7))"
                        : ing.depth === "back"
                          ? "blur(2.2px) drop-shadow(0 12px 18px rgba(0,0,0,0.6))"
                          : "drop-shadow(0 16px 22px rgba(0,0,0,0.68))",
                    opacity: ing.depth === "back" ? 0.72 : 0.96,
                  };

                  return (
                    <motion.div
                      key={`${active.id}-${ing.src}-${idx}`}
                      style={
                        prefersReducedMotion
                          ? depthStyle
                          : { ...depthStyle, x: planeX, y: planeY }
                      }
                      initial={
                        prefersReducedMotion
                          ? { opacity: 1 }
                          : { opacity: 0, scale: 0.45, rotate: ing.rotateDeg - 18 }
                      }
                      animate={{
                        opacity: ing.depth === "back" ? 0.72 : 0.96,
                        scale: 1,
                        rotate: ing.rotateDeg,
                      }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.5, rotate: ing.rotateDeg + 15 }
                      }
                      transition={{
                        duration: 0.6,
                        delay: prefersReducedMotion ? 0 : 0.06 * idx,
                        ease: STAGE_EASE,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ing.src}
                        alt={isEn ? ing.labelEn : ing.labelFr}
                        width={ing.sizePx}
                        height={ing.sizePx}
                        loading="lazy"
                        style={{ width: ing.sizePx, height: ing.sizePx }}
                        className={`object-contain ${
                          ing.floatVariant === "a"
                            ? "animate-float-ingredient-a"
                            : "animate-float-ingredient-b"
                        }`}
                      />
                    </motion.div>
                  );
                })}
              </motion.div>
            </AnimatePresence>

            {/* Studio Rim Aura + Ground Reflection Pedestal */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-6 h-8 w-52 rounded-full blur-xl opacity-75 transition-colors duration-700"
              style={{ backgroundColor: active.glowColor }}
            />

            {/* Central Levitating Luxury Flacon */}
            <motion.div
              style={
                prefersReducedMotion
                  ? undefined
                  : {
                      x: bottleX,
                      y: bottleY,
                      rotateX: bottleRotateX,
                      rotateY: bottleRotateY,
                      transformPerspective: 1000,
                    }
              }
              className="relative z-20 flex items-center justify-center"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`bottle-${active.id}`}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 0, y: 34, scale: 0.88, rotate: -5 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -26, scale: 0.9, rotate: 5 }
                  }
                  transition={{ duration: 0.55, ease: STAGE_EASE }}
                  className="animate-float-bottle"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={active.bottleAsset}
                    alt={`${active.name} — ${active.house} (${isEn ? active.familyLabelEn : active.familyLabelFr})`}
                    width={310}
                    height={400}
                    className="h-[260px] sm:h-[330px] lg:h-[380px] w-auto object-contain drop-shadow-[0_28px_46px_rgba(0,0,0,0.85)]"
                  />
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>

          {/* RIGHT COLUMN: Vertical Signature Rail + Graduated Dial (Desktop) / Horizontal Snap Strip (Mobile) */}
          <div className="lg:col-span-3 order-3 flex flex-col gap-3">
            {/* Desktop Vertical Selector Rail */}
            <div className="hidden lg:flex items-center gap-3">
              {/* Vertical Graduated Dial Indicator */}
              <div className="flex flex-col items-center justify-between self-stretch py-3">
                <button
                  type="button"
                  onClick={() => selectIndex(activeIndex - 1)}
                  aria-label={isEn ? "Previous signature" : "Signature précédente"}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-slate-300 hover:border-amber-300/50 hover:text-amber-200 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80"
                >
                  <ChevronUp aria-hidden={true} className="h-3.5 w-3.5" />
                </button>
                <div
                  aria-hidden="true"
                  className="relative my-2 flex flex-1 flex-col items-center justify-around"
                >
                  <span className="absolute inset-y-0 w-px bg-white/15" />
                  {SHOWCASE_SIGNATURES.map((sig, idx) => (
                    <span
                      key={sig.id}
                      className={`relative z-10 rounded-full transition-all duration-300 ${
                        idx === activeIndex
                          ? "h-3 w-3 bg-amber-300 shadow-[0_0_12px_rgba(245,190,66,0.95)]"
                          : "h-1.5 w-1.5 bg-white/35"
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => selectIndex(activeIndex + 1)}
                  aria-label={isEn ? "Next signature" : "Signature suivante"}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-slate-300 hover:border-amber-300/50 hover:text-amber-200 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80"
                >
                  <ChevronDown aria-hidden={true} className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* 7 Interactive Miniature Signature Buttons */}
              <div
                role="tablist"
                aria-label={isEn ? "Featured Oriental fragrances" : "Fragrances orientales phares"}
                className="flex-1 space-y-1.5"
              >
                {SHOWCASE_SIGNATURES.map((sig, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={sig.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      onClick={() => selectIndex(idx)}
                      className={`group flex w-full items-center gap-2.5 rounded-2xl border px-2.5 py-1.5 text-left cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 ${
                        isCurrent
                          ? "border-amber-300/55 bg-white/[0.12] shadow-[0_12px_28px_-10px_rgba(0,0,0,0.8)] backdrop-blur-xl"
                          : "border-white/10 bg-black/35 hover:border-white/25 hover:bg-white/[0.07] backdrop-blur-md"
                      }`}
                    >
                      <div className="flex h-9 w-8 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-black/50 p-0.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sig.bottleAsset}
                          alt=""
                          aria-hidden="true"
                          width={28}
                          height={34}
                          loading="lazy"
                          className={`h-8 w-auto object-contain transition-transform duration-300 ${
                            isCurrent ? "scale-110" : "opacity-80 group-hover:scale-105"
                          }`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-xs font-semibold transition-colors ${
                            isCurrent ? "text-amber-200" : "text-slate-100 group-hover:text-white"
                          }`}
                        >
                          {sig.shortName}
                        </p>
                        <p className="truncate text-[10px] text-slate-400">{sig.house}</p>
                      </div>
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor: isCurrent ? sig.accentHex : "rgba(255,255,255,0.22)",
                          boxShadow: isCurrent ? `0 0 10px ${sig.accentHex}` : "none",
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile/Tablet Native Swipeable Horizontal Snap Strip */}
            <div
              role="tablist"
              aria-label={isEn ? "Featured Oriental fragrances" : "Fragrances orientales phares"}
              className="showcase-snap-rail flex lg:hidden items-center gap-2.5 overflow-x-auto pb-1"
            >
              {SHOWCASE_SIGNATURES.map((sig, idx) => {
                const isCurrent = idx === activeIndex;
                return (
                  <button
                    key={sig.id}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    onClick={() => selectIndex(idx)}
                    className={`showcase-snap-item flex shrink-0 items-center gap-2.5 rounded-2xl border px-3 py-2 text-left cursor-pointer transition-all ${
                      isCurrent
                        ? "border-amber-300/60 bg-white/[0.14] backdrop-blur-xl"
                        : "border-white/12 bg-black/45 backdrop-blur-md"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sig.bottleAsset}
                      alt=""
                      aria-hidden="true"
                      width={24}
                      height={32}
                      loading="lazy"
                      className="h-8 w-auto object-contain"
                    />
                    <div>
                      <p className={`text-xs font-semibold ${isCurrent ? "text-amber-200" : "text-white"}`}>
                        {sig.shortName}
                      </p>
                      <p className="text-[10px] text-slate-400">{sig.house}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
