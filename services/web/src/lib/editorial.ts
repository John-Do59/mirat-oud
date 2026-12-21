import type { AppLocale } from "@/i18n/routing";
import type { PerfumeDetail } from "./types";
import { CONCENTRATION_LABELS, getOlfactoryTheme } from "./olfactory";

const ACCORD_FR_MAP: Record<string, string> = {
  oud: "oud résineux",
  amber: "ambre doré",
  "warm spicy": "épices chaudes",
  "fresh spicy": "épices fraîches",
  "soft spicy": "épices douces",
  woody: "bois nobles",
  vanilla: "vanille enveloppante",
  sweet: "douceur gourmande",
  caramel: "caramel ambré",
  honey: "miel doré",
  balsamic: "baumes résineux",
  smoky: "volutes fumées",
  leather: "cuir velouté",
  tobacco: "tabac miellé",
  rose: "rose veloutée",
  floral: "fleurs lumineuses",
  "white floral": "fleurs blanches solaires",
  "yellow floral": "fleurs jaunes miellées",
  iris: "iris poudré",
  powdery: "nuage poudré",
  musky: "muscs soyeux",
  citrus: "agrumes ciselés",
  aromatic: "herbes aromatiques",
  fresh: "fraîcheur cristalline",
  aquatic: "embruns aquatiques",
  marine: "brise marine",
  green: "feuillage vert",
  fruity: "fruits juteux",
  tropical: "fruits exotiques",
  cinnamon: "cannelle ardente",
  coffee: "café torréfié",
  cacao: "cacao noir",
  patchouli: "patchouli profond",
  earthy: "accents terreux",
  mossy: "mousse de chêne",
  nutty: "éclats de noisette",
  almond: "amande douce",
  lactonic: "crème lactée",
  metallic: "éclat minéral",
  animalic: "sillage animal",
  herbal: "infusion herbacée",
  lavender: "lavande aromatique",
  violet: "violette délicate",
};

export function translateAccordFr(accord: string): string {
  const key = accord.trim().toLowerCase();
  return ACCORD_FR_MAP[key] ?? accord;
}

/**
 * Returns the native English accord from DuckDB when locale === "en",
 * or the curated French perfumery translation when locale === "fr".
 */
export function localizeAccord(accord: string, locale: AppLocale = "fr"): string {
  const trimmed = accord.trim();
  if (!trimmed) return accord;
  if (locale === "en") {
    return trimmed;
  }
  return translateAccordFr(trimmed);
}

/**
 * Translates backend French ML performance/SHAP strings into English when locale === "en".
 */
export function localizeMlLabel(label: string, locale: AppLocale = "fr"): string {
  if (locale !== "en") return label;
  const trimmed = label.trim();
  const exactMap: Record<string, string> = {
    "Très longue tenue (8–12 h)": "Very long-lasting (8–12 h)",
    "Longue tenue (6–8 h)": "Long-lasting (6–8 h)",
    "Tenue modérée (4–6 h)": "Moderate longevity (4–6 h)",
    "Tenue légère (2–4 h)": "Light longevity (2–4 h)",
    "Éternelle (12 h+)": "Eternal (12 h+)",
    "Énorme": "Enormous",
    "Fort": "Strong",
    "Modéré": "Moderate",
    "Intime": "Intimate",
    "Masse molaire élevée": "High molecular weight",
    "Masse molaire moyenne": "Mean molecular weight",
    "Volatilité basse": "Low volatility",
    "Volatilité moyenne": "Mean volatility",
    "Ratio notes de fond": "Base notes ratio",
    "Ratio notes de tête": "Top notes ratio",
    "Nombre de notes": "Note count",
    "Concentration Extrait/Huile": "Extrait / Oil concentration",
    "Maison orientale": "Oriental house",
  };
  if (exactMap[trimmed]) return exactMap[trimmed];
  if (trimmed.startsWith("Accord ")) return `${trimmed.slice(7)} accord`;
  if (trimmed.startsWith("Note ")) return `${trimmed.slice(5)} note`;
  if (trimmed.startsWith("Bois d'Oud")) return "Agarwood (Oud)";
  if (trimmed.startsWith("Vanille")) return "Vanilla";
  if (trimmed.startsWith("Ambre")) return "Amber";
  if (trimmed.startsWith("Safran")) return "Saffron";
  if (trimmed.startsWith("Encens")) return "Incense";
  if (trimmed.startsWith("Musc")) return "Musk";
  if (trimmed.startsWith("Bois de Santal")) return "Sandalwood";
  if (trimmed.startsWith("Cèdre")) return "Cedarwood";
  if (trimmed.startsWith("Cannelle")) return "Cinnamon";
  if (trimmed.startsWith("Fève Tonka")) return "Tonka Bean";
  if (trimmed.startsWith("Bergamote")) return "Bergamot";
  if (trimmed.startsWith("Lavande")) return "Lavender";
  if (trimmed.startsWith("Cuir")) return "Leather";
  if (trimmed.startsWith("Tabac")) return "Tobacco";
  return trimmed;
}

/**
 * Strips the repetitive Fragrantica template prefix ("X by Y is a... Top notes are... base notes are...")
 * to surface the real brand editorial storytelling present in ~58% (~80,800) of perfumes.
 */
export function extractBrandStory(rawDescription?: string | null): string | null {
  if (!rawDescription) return null;
  const cleaned = rawDescription.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return null;

  const boilerplateRegex =
    /(?:base notes? (?:are|is) [^.]+\.|middle notes? (?:are|is) [^.]+\.|top notes? (?:are|is) [^.]+\.|was launched in \d{4}\.|the nose behind this fragrance is [^.]+\.|was created by [^.]+\.|is a [^.]+ fragrance for [^.]+\.)\s*/gi;

  let cutIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = boilerplateRegex.exec(cleaned)) !== null) {
    const end = match.index + match[0].length;
    if (end > cutIndex) {
      cutIndex = end;
    }
  }

  const story = cleaned.slice(cutIndex).trim();
  if (story.length < 65) {
    return null;
  }
  return story;
}

/**
 * Generates an evocative, niche-perfumery editorial portrait ("Portrait de Sommelier" / "Sommelier Portrait")
 * for 100% of perfumes using verified dataset accords, pyramid, concentration, seasonality, and metrics.
 */
export function generateSommelierPortrait(
  perfume: PerfumeDetail,
  locale: AppLocale = "fr"
): string {
  const theme = getOlfactoryTheme(perfume.olfactory_family);
  const conc = CONCENTRATION_LABELS[perfume.concentration_type];

  const topNotes = perfume.pyramid.top.slice(0, 2).map((n) => n.name);
  const midNotes = perfume.pyramid.middle.slice(0, 2).map((n) => n.name);
  const baseNotes = perfume.pyramid.base.slice(0, 2).map((n) => n.name);
  const lon = perfume.community.longevity_score;
  const sil = perfume.community.sillage_score;

  if (locale === "en") {
    const concLabel =
      perfume.concentration_type !== "unknown" && conc
        ? conc.labelEn.toLowerCase()
        : "composition";
    const topAccords = perfume.accords.slice(0, 3).map((a) => a.name.trim().toLowerCase());
    const accordPhrase =
      topAccords.length >= 2
        ? `blending ${topAccords[0]} and ${topAccords[1]}${topAccords[2] ? ` over a nuance of ${topAccords[2]}` : ""}`
        : topAccords.length === 1
          ? `centered around ${topAccords[0]}`
          : `true to the ${theme.labelEn.toLowerCase()} universe`;

    let evolutionSentence = "";
    if (topNotes.length > 0 && baseNotes.length > 0) {
      const heartBit = midNotes.length > 0 ? `, evolves into a heart of ${midNotes.join(" & ")}` : "";
      evolutionSentence = ` The opening brightens with ${topNotes.join(" and ")}${heartBit}, before settling deeply onto a base of ${baseNotes.join(" & ")}.`;
    } else if (perfume.pyramid.flat.length >= 3) {
      const flatNames = perfume.pyramid.flat.slice(0, 3).map((n) => n.name);
      evolutionSentence = ` Its linear architecture reveals a continuous interplay of ${flatNames[0]}, ${flatNames[1]}, and ${flatNames[2]}.`;
    }

    const presence =
      lon && lon >= 4.0
        ? "with remarkable longevity"
        : lon && lon >= 3.3
          ? "with dependable all-day staying power"
          : sil && sil >= 2.8
            ? "with an assertive trail"
            : "with refined composure";

    const moment =
      perfume.seasonality.dominant_daypart === "night"
        ? "nocturnal and magnetic"
        : perfume.seasonality.dominant_daypart === "day"
          ? "luminous and polished"
          : "versatile and distinctive";

    const houseContext = perfume.is_oriental_house
      ? `Crafted by Oriental house ${perfume.brand}, this`
      : `Created by ${perfume.brand}, this`;

    return `${houseContext} ${moment} ${concLabel} stands out as a signature ${presence}, ${accordPhrase}.${evolutionSentence}`;
  }

  const concLabel =
    perfume.concentration_type !== "unknown" && conc
      ? conc.label.toLowerCase()
      : "composition";

  const topAccords = perfume.accords.slice(0, 3).map((a) => translateAccordFr(a.name));
  const accordPhrase =
    topAccords.length >= 2
      ? `mêlant ${topAccords[0]} et ${topAccords[1]}${topAccords[2] ? ` sur un souffle de ${topAccords[2]}` : ""}`
      : topAccords.length === 1
        ? `centrée sur ${topAccords[0]}`
        : `fidèle à l'univers ${theme.labelFr.toLowerCase()}`;

  let evolutionSentence = "";
  if (topNotes.length > 0 && baseNotes.length > 0) {
    const heartBit = midNotes.length > 0 ? `, évolue vers un cœur de ${midNotes.join(" & ")}` : "";
    evolutionSentence = ` L'ouverture s'illumine autour de ${topNotes.join(" et ")}${heartBit}, avant de s'ancrer durablement sur un fond de ${baseNotes.join(" & ")}.`;
  } else if (perfume.pyramid.flat.length >= 3) {
    const flatNames = perfume.pyramid.flat.slice(0, 3).map((n) => n.name);
    evolutionSentence = ` Sa structure linéaire révèle un dialogue continu entre ${flatNames[0]}, ${flatNames[1]} et ${flatNames[2]}.`;
  }

  const presence =
    lon && lon >= 4.0
      ? "d'une tenue remarquable"
      : lon && lon >= 3.3
        ? "d'une belle tenue quotidienne"
        : sil && sil >= 2.8
          ? "au sillage affirmé"
          : "à l'élégance maîtrisée";

  const moment =
    perfume.seasonality.dominant_daypart === "night"
      ? "nocturne et magnétique"
      : perfume.seasonality.dominant_daypart === "day"
        ? "lumineuse et racée"
        : "polyvalente et singulière";

  const houseContext = perfume.is_oriental_house
    ? `Signée par la maison orientale ${perfume.brand}, cette`
    : `Imaginée par ${perfume.brand}, cette`;

  return `${houseContext} ${concLabel} ${moment} s'impose comme une signature ${presence}, ${accordPhrase}.${evolutionSentence}`;
}

export interface WearingGuide {
  occasionTitle: string;
  occasionSubtitle: string;
  presenceLabel: string;
  valueLabel: string | null;
  valueScore: number | null;
  winterPct: number;
  springPct: number;
  summerPct: number;
  autumnPct: number;
  dayPct: number;
  nightPct: number;
}

export function getWearingGuide(
  perfume: PerfumeDetail,
  locale: AppLocale = "fr"
): WearingGuide {
  const sea = perfume.seasonality;
  const domSeason = sea.dominant_season;
  const domDaypart = sea.dominant_daypart;

  let occasionTitle = locale === "en" ? "Versatile Signature" : "Signature Polyvalente";
  let occasionSubtitle =
    locale === "en"
      ? "Balanced to accompany both daytime wear and evening occasions."
      : "Équilibrée pour accompagner vos journées comme vos soirées.";

  if ((domSeason === "winter" || domSeason === "autumn") && domDaypart === "night") {
    occasionTitle = locale === "en" ? "Cool Evenings & Formal Events" : "Soirées Fraîches & Événements";
    occasionSubtitle =
      locale === "en"
        ? "Shines in cool weather, formal dinners, and nocturnal outings."
        : "S'épanouit pleinement par temps frais, dîners habillés et sorties nocturnes.";
  } else if (domSeason === "winter" || domSeason === "autumn") {
    occasionTitle = locale === "en" ? "Cool Seasons & Statement Wear" : "Saisons Fraîches & Caractère";
    occasionSubtitle =
      locale === "en"
        ? "Ideal in autumn and winter to wrap your presence in warm elegance."
        : "Idéal en automne et hiver pour réchauffer la silhouette avec élégance.";
  } else if (domSeason === "summer" && domDaypart === "day") {
    occasionTitle = locale === "en" ? "Solar Radiance & Summer Days" : "Éclat Solaire & Journées d'Été";
    occasionSubtitle =
      locale === "en"
        ? "Effortless in high heat, from the office to summer escapes."
        : "Parfait sous la chaleur, au bureau comme en escapade estivale.";
  } else if (domSeason === "spring") {
    occasionTitle = locale === "en" ? "Transitional Season Signature" : "Signature de Mi-Saison";
    occasionSubtitle =
      locale === "en"
        ? "Airy and polished, ideal from spring through early autumn."
        : "Aérien et raffiné, idéal du printemps aux débuts d'automne.";
  } else if (domDaypart === "night") {
    occasionTitle = locale === "en" ? "Nocturnal Trail & Allure" : "Sillage Nocturne & Séduction";
    occasionSubtitle =
      locale === "en"
        ? "Designed to leave a lasting impression after sunset."
        : "Pensé pour marquer les esprits dès la tombée du soir.";
  }

  const sil = perfume.community.sillage_score;
  const presenceLabel =
    locale === "en"
      ? sil === null
        ? "Balanced presence"
        : sil >= 3.2
          ? "Powerful Sillage"
          : sil >= 2.5
            ? "Assertive Projection"
            : sil >= 1.9
              ? "Moderate Aura"
              : "Skin Scent & Intimate"
      : sil === null
        ? "Présence équilibrée"
        : sil >= 3.2
          ? "Sillage Puissant"
          : sil >= 2.5
            ? "Projection Affirmée"
            : sil >= 1.9
              ? "Aura Modérée"
              : "Peau & Intime";

  const pv = perfume.community.price_value_score;
  let valueLabel: string | null = null;
  if (pv !== null) {
    if (locale === "en") {
      if (pv >= 4.0) valueLabel = "Outstanding value for money";
      else if (pv >= 3.4) valueLabel = "Great value for money";
      else if (pv >= 2.7) valueLabel = "Fair price-to-quality ratio";
      else valueLabel = "Luxury / collector positioning";
    } else {
      if (pv >= 4.0) valueLabel = "Rapport qualité-prix exceptionnel";
      else if (pv >= 3.4) valueLabel = "Très bon rapport qualité-prix";
      else if (pv >= 2.7) valueLabel = "Prix cohérent avec la qualité";
      else valueLabel = "Positionnement luxe / collector";
    }
  }

  // Defensively handle both 0..1 fractions (legacy/cached) and 0..100 percentages at group level
  const rawSeasons = [sea.winter_pct, sea.spring_pct, sea.summer_pct, sea.autumn_pct].filter(
    (v): v is number => v !== null && !Number.isNaN(v)
  );
  const seasonsAreFractions = rawSeasons.length > 0 && Math.max(...rawSeasons) <= 1;
  const toSeasonPct = (val: number | null, fallback: number): number => {
    if (val === null || Number.isNaN(val)) return fallback;
    return Math.max(0, Math.min(100, seasonsAreFractions ? val * 100 : val));
  };

  const rawDayNight = [sea.day_pct, sea.night_pct].filter(
    (v): v is number => v !== null && !Number.isNaN(v)
  );
  const dayNightAreFractions = rawDayNight.length > 0 && Math.max(...rawDayNight) <= 1;
  const toDayNightPct = (val: number | null, fallback: number): number => {
    if (val === null || Number.isNaN(val)) return fallback;
    return Math.max(0, Math.min(100, dayNightAreFractions ? val * 100 : val));
  };

  return {
    occasionTitle,
    occasionSubtitle,
    presenceLabel,
    valueLabel,
    valueScore: pv,
    winterPct: toSeasonPct(sea.winter_pct, 25),
    springPct: toSeasonPct(sea.spring_pct, 25),
    summerPct: toSeasonPct(sea.summer_pct, 25),
    autumnPct: toSeasonPct(sea.autumn_pct, 25),
    dayPct: toDayNightPct(sea.day_pct, 50),
    nightPct: toDayNightPct(sea.night_pct, 50),
  };
}

/**
 * Short sensory facet descriptor displayed inside frosted NoteCapsules.
 */
export function getNoteFacetLabel(slug: string, locale: AppLocale = "fr"): string {
  const s = slug.toLowerCase();
  if (/(oud|agarwood)/.test(s)) return locale === "en" ? "Noble resinous wood" : "Bois résineux noble";
  if (/(cedar|sandal|vetiver|birch|guaiac|oak|patchouli|wood|cypress|pine)/.test(s)) {
    return locale === "en" ? "Structured wood" : "Boisé structurant";
  }
  if (/(amber|resin|benzoin|incense|olibanum|myrrh|labdanum|frankincense|balsam|ambergris|ambroxan)/.test(s)) {
    return locale === "en" ? "Balsam & resin" : "Baume & résine";
  }
  if (/(vanilla|tonka|caramel|praline|sugar|marshmallow|cream|milk|almond|coconut|honey)/.test(s)) {
    return locale === "en" ? "Velvety gourmand" : "Gourmand suave";
  }
  if (/(bergamot|lemon|orange|grapefruit|mandarin|lime|yuzu|citron|neroli|citrus|petitgrain)/.test(s)) {
    return locale === "en" ? "Crisp citrus" : "Éclat hespéridé";
  }
  if (/(rose|jasmine|iris|violet|lavender|tuberose|ylang|orange-blossom|lily|peony|magnolia|orchid|geranium)/.test(s)) {
    return locale === "en" ? "Velvety petal" : "Pétale velouté";
  }
  if (/(saffron|cinnamon|cardamom|pepper|nutmeg|clove|ginger|spice|cumin|anise|coriander)/.test(s)) {
    return locale === "en" ? "Vibrant spice" : "Épice vibrante";
  }
  if (/(tobacco|leather|suede|smoke)/.test(s)) return locale === "en" ? "Leather & character" : "Cuir & caractère";
  if (/(mint|basil|sage|tea|green|leaf|rosemary|thyme|marine|sea|aquatic)/.test(s)) {
    return locale === "en" ? "Aromatic breeze" : "Souffle aromatique";
  }
  if (/(apple|pear|peach|plum|cherry|pineapple|berry|currant|raspberry|mango|fig|dates|fruity)/.test(s)) {
    return locale === "en" ? "Juicy fruit" : "Pulpe fruitée";
  }
  if (/(coffee|cacao|chocolate|rum|cognac|whiskey|boozy|hazelnut|pistachio)/.test(s)) {
    return locale === "en" ? "Roasted accord" : "Accord torréfié";
  }
  return locale === "en" ? "Musk & transparency" : "Musc & transparence";
}
