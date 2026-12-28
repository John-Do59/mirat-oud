import type { AppLocale } from "@/i18n/routing";
import type { NoteItem, OlfactoryFamily, OlfactoryPyramid } from "./types";

/**
 * Complete catalog of 26 verified haute-parfumerie transparent RGBA studio WebP cutouts
 * stored under `services/web/public/ingredients/`.
 */
export const VERIFIED_STUDIO_ASSETS = new Set<string>([
  // Core 14 Oriental & Classical Ingredients
  "/ingredients/oud.webp",
  "/ingredients/amber.webp",
  "/ingredients/vanilla.webp",
  "/ingredients/saffron.webp",
  "/ingredients/rose.webp",
  "/ingredients/bergamot.webp",
  "/ingredients/cinnamon.webp",
  "/ingredients/cardamom.webp",
  "/ingredients/tonka-bean.webp",
  "/ingredients/incense.webp",
  "/ingredients/sandalwood.webp",
  "/ingredients/tobacco.webp",
  "/ingredients/jasmine.webp",
  "/ingredients/musk.webp",
  // Expanded 12 High-Frequency Botanical, Fruit, Gourmand, Wood & Leather Cutouts
  "/ingredients/coffee.webp",
  "/ingredients/praline.webp",
  "/ingredients/dates.webp",
  "/ingredients/apple.webp",
  "/ingredients/pineapple.webp",
  "/ingredients/lemon.webp",
  "/ingredients/lavender.webp",
  "/ingredients/leather.webp",
  "/ingredients/cedar.webp",
  "/ingredients/orange-blossom.webp",
  "/ingredients/vetiver.webp",
  "/ingredients/coconut.webp",
]);

/**
 * Maps any of the 2,584 catalog note slugs/names to the closest of our 26 verified
 * transparent-background studio macro WebP cutouts (zero 404s, uniform luxury lighting).
 */
export function resolveStudioIngredientPath(slug: string, name?: string): string | null {
  const s = `${slug} ${name ?? ""}`.toLowerCase();

  // Woods & Resins (most specific first)
  if (/(oud|agarwood|akigalawood|ebony|palisander)/.test(s)) return "/ingredients/oud.webp";
  if (/(vetiver|papyrus|hay|khus|patchouli|oakmoss|oak-moss|moss)/.test(s)) {
    return "/ingredients/vetiver.webp";
  }
  if (/(cedar|cypress|pine|fir|juniper|guaiac|birch|woody|woods|driftwood|teak|hinoki)/.test(s)) {
    return "/ingredients/cedar.webp";
  }
  if (/(sandalwood|sandal|cashmeran|amyris)/.test(s)) return "/ingredients/sandalwood.webp";
  if (/(incense|olibanum|frankincense|elemi|opoponax|smoke|copal|myrrh)/.test(s)) {
    return "/ingredients/incense.webp";
  }
  if (/(amber|ambroxan|ambergris|labdanum|benzoin|balsam|resin|honey|beeswax)/.test(s)) {
    return "/ingredients/amber.webp";
  }

  // Leather & Tobacco
  if (/(leather|suede|saffiano|castoreum)/.test(s)) return "/ingredients/leather.webp";
  if (/(tobacco|cigar)/.test(s)) return "/ingredients/tobacco.webp";

  // Gourmands, Coffee, Dates, Coconut & Sweet
  if (/(coffee|espresso|mocha|cappuccino|qahwa|cacao|chocolate|cocoa)/.test(s)) {
    return "/ingredients/coffee.webp";
  }
  if (/(praline|caramel|toffee|butterscotch|nougat|sugar|candy|marshmallow|gourmand|hazelnut|pistachio|chestnut)/.test(s)) {
    return "/ingredients/praline.webp";
  }
  if (/(date|dates|fig|plum|dried-fruit|raisin|prune|cherry|pomegranate|blackberry|currant|raspberry|berry)/.test(s)) {
    return "/ingredients/dates.webp";
  }
  if (/(coconut|milk|cream|lactonic|almond|whipped)/.test(s)) return "/ingredients/coconut.webp";
  if (/(tonka|coumarin)/.test(s)) return "/ingredients/tonka-bean.webp";
  if (/(vanilla|vanillin)/.test(s)) return "/ingredients/vanilla.webp";

  // Fruits & Citrus
  if (/(pineapple|mango|passion|tropical|papaya|guava|lychee|peach|apricot)/.test(s)) {
    return "/ingredients/pineapple.webp";
  }
  if (/(apple|pear|quince|melon|watermelon)/.test(s)) return "/ingredients/apple.webp";
  if (/(lemon|lime|citron|yuzu|grapefruit)/.test(s)) return "/ingredients/lemon.webp";
  if (/(bergamot|mandarin|tangerine|orange|citrus|blood-orange|clementine|petitgrain)/.test(s)) {
    return "/ingredients/bergamot.webp";
  }

  // Spices
  if (/(saffron|pepper|pink-pepper|black-pepper|pimento|ginger|chili|allspice)/.test(s)) {
    return "/ingredients/saffron.webp";
  }
  if (/(cinnamon|nutmeg|clove|anise|caraway|cumin|spic)/.test(s)) return "/ingredients/cinnamon.webp";
  if (/(cardamom|coriander|fennel|sage|basil|mint|rosemary|thyme|herbal|green|tea|eucalyptus|wormwood|oregano)/.test(s)) {
    return "/ingredients/cardamom.webp";
  }

  // Florals
  if (/(lavender|lavandin|iris|orris|violet|heliotrope|orchid|lilac|wisteria)/.test(s)) {
    return "/ingredients/lavender.webp";
  }
  if (/(orange-blossom|neroli|white-flower|gardenia|magnolia|lily|tiare|frangipani|freesia|honeysuckle)/.test(s)) {
    return "/ingredients/orange-blossom.webp";
  }
  if (/(rose|peony|geranium|hibiscus|camellia|carnation)/.test(s)) return "/ingredients/rose.webp";
  if (/(jasmine|tuberose|ylang|mahonial|osmanthus|floral|blossom|flower|mimosa)/.test(s)) {
    return "/ingredients/jasmine.webp";
  }

  // Musks & Clean Molecules
  if (/(musk|cashmere|cotton|powdery|ambrette|iso-e|hedione|aldehyde|marine|aquatic|watery|ozonic|sea)/.test(s)) {
    return "/ingredients/musk.webp";
  }

  return null;
}

export interface ResolvedOrbitIngredient {
  src: string;
  label: string;
  tier: "top" | "middle" | "base";
  top: string;
  left: string;
  sizePx: number;
  depth: "front" | "mid" | "back";
  floatVariant: "a" | "b";
  rotateDeg: number;
}

/** Balanced 5-slot orbital layout around a centered floating flacon */
const ORBIT_SLOTS: Array<
  Pick<ResolvedOrbitIngredient, "top" | "left" | "sizePx" | "depth" | "floatVariant" | "rotateDeg">
> = [
  // Slot 0: Lower-left foreground bokeh hero (Base anchor)
  { top: "73%", left: "16%", sizePx: 78, depth: "front", floatVariant: "a", rotateDeg: -12 },
  // Slot 1: Upper-right crisp focus (Top sparkle)
  { top: "17%", left: "82%", sizePx: 70, depth: "mid", floatVariant: "b", rotateDeg: 11 },
  // Slot 2: Lower-right midground (Heart / Base balance)
  { top: "76%", left: "82%", sizePx: 66, depth: "mid", floatVariant: "a", rotateDeg: 9 },
  // Slot 3: Upper-left soft background bokeh (Top / Heart)
  { top: "19%", left: "17%", sizePx: 56, depth: "back", floatVariant: "b", rotateDeg: -14 },
  // Slot 4: Mid-right subtle accent
  { top: "48%", left: "86%", sizePx: 54, depth: "back", floatVariant: "a", rotateDeg: 14 },
];

const FAMILY_FALLBACK_INGREDIENTS: Record<
  OlfactoryFamily,
  Array<{ src: string; labelFr: string; labelEn: string; tier: "top" | "middle" | "base" }>
> = {
  amber_oriental: [
    { src: "/ingredients/oud.webp", labelFr: "Bois d'Oud", labelEn: "Agarwood (Oud)", tier: "base" },
    { src: "/ingredients/saffron.webp", labelFr: "Safran", labelEn: "Saffron", tier: "top" },
    { src: "/ingredients/amber.webp", labelFr: "Ambre Doré", labelEn: "Golden Amber", tier: "base" },
    { src: "/ingredients/incense.webp", labelFr: "Encens", labelEn: "Incense", tier: "middle" },
  ],
  gourmand: [
    { src: "/ingredients/vanilla.webp", labelFr: "Vanille", labelEn: "Vanilla", tier: "base" },
    { src: "/ingredients/cinnamon.webp", labelFr: "Cannelle", labelEn: "Cinnamon", tier: "top" },
    { src: "/ingredients/praline.webp", labelFr: "Praline", labelEn: "Praline", tier: "middle" },
    { src: "/ingredients/tonka-bean.webp", labelFr: "Fève Tonka", labelEn: "Tonka Bean", tier: "base" },
  ],
  woody_spicy: [
    { src: "/ingredients/cedar.webp", labelFr: "Bois de Cèdre", labelEn: "Cedarwood", tier: "base" },
    { src: "/ingredients/cardamom.webp", labelFr: "Cardamome", labelEn: "Cardamom", tier: "top" },
    { src: "/ingredients/sandalwood.webp", labelFr: "Bois de Santal", labelEn: "Sandalwood", tier: "base" },
    { src: "/ingredients/vetiver.webp", labelFr: "Vétiver", labelEn: "Vetiver", tier: "base" },
  ],
  floral_powdery: [
    { src: "/ingredients/rose.webp", labelFr: "Rose", labelEn: "Rose", tier: "middle" },
    { src: "/ingredients/lavender.webp", labelFr: "Lavande & Iris", labelEn: "Lavender & Iris", tier: "middle" },
    { src: "/ingredients/musk.webp", labelFr: "Musc Blanc", labelEn: "White Musk", tier: "base" },
    { src: "/ingredients/orange-blossom.webp", labelFr: "Fleur d'Oranger", labelEn: "Orange Blossom", tier: "top" },
  ],
  fresh_citrus: [
    { src: "/ingredients/bergamot.webp", labelFr: "Bergamote", labelEn: "Bergamot", tier: "top" },
    { src: "/ingredients/lemon.webp", labelFr: "Citron", labelEn: "Lemon", tier: "top" },
    { src: "/ingredients/musk.webp", labelFr: "Musc Frais", labelEn: "Fresh Musk", tier: "base" },
    { src: "/ingredients/lavender.webp", labelFr: "Lavande", labelEn: "Lavender", tier: "middle" },
  ],
};

function getLocalizedNoteLabel(note: NoteItem, locale: AppLocale): string {
  if (locale === "en") return note.name;
  return note.label_fr && note.label_fr !== note.name ? note.label_fr : note.name;
}

/**
 * Selects up to 5 unique detached studio ingredients directly matching a perfume's real
 * olfactory pyramid (`base` foreground anchor, `top` upper sparkle, `middle` heart balance).
 * Falls back gracefully to family signature ingredients only when a catalog entry lacks notes.
 */
export function selectOrbitIngredientsForPerfume(
  pyramid: OlfactoryPyramid,
  family: OlfactoryFamily,
  locale: AppLocale,
  maxItems = 5
): ResolvedOrbitIngredient[] {
  const picked: Array<{ src: string; label: string; tier: "top" | "middle" | "base" }> = [];
  const usedAssets = new Set<string>();

  const tryAddFromTier = (notes: NoteItem[], tier: "top" | "middle" | "base", cap: number) => {
    let added = 0;
    for (const note of notes) {
      if (picked.length >= maxItems || added >= cap) break;
      const src =
        note.asset_path && VERIFIED_STUDIO_ASSETS.has(note.asset_path)
          ? note.asset_path
          : resolveStudioIngredientPath(note.slug, note.name);
      if (!src || usedAssets.has(src)) continue;
      usedAssets.add(src);
      picked.push({ src, label: getLocalizedNoteLabel(note, locale), tier });
      added += 1;
    }
  };

  // Interleave Base (slot 0 foreground), Top (slot 1 upper), Heart (slot 2), then secondaries
  tryAddFromTier(pyramid.base, "base", 1);
  tryAddFromTier(pyramid.top, "top", 1);
  tryAddFromTier(pyramid.middle, "middle", 1);
  tryAddFromTier(pyramid.top, "top", 1);
  tryAddFromTier(pyramid.base, "base", 1);
  tryAddFromTier(pyramid.middle, "middle", 2);
  tryAddFromTier(pyramid.flat, "middle", maxItems);

  // Ensure every single one of the 140,237 pages has at least 3 lush orbiting ingredients
  if (picked.length < 3) {
    const fallbacks = FAMILY_FALLBACK_INGREDIENTS[family] ?? FAMILY_FALLBACK_INGREDIENTS.amber_oriental;
    for (const fb of fallbacks) {
      if (picked.length >= 4) break;
      if (usedAssets.has(fb.src)) continue;
      usedAssets.add(fb.src);
      picked.push({
        src: fb.src,
        label: locale === "en" ? fb.labelEn : fb.labelFr,
        tier: fb.tier,
      });
    }
  }

  return picked.slice(0, maxItems).map((item, idx) => ({
    ...item,
    ...ORBIT_SLOTS[idx % ORBIT_SLOTS.length],
  }));
}
