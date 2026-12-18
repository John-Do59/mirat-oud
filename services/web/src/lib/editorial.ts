import type { PerfumeDetail } from "./types";
import { CONCENTRATION_LABELS, SEASON_LABELS_FR, getOlfactoryTheme } from "./olfactory";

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
 * Generates an evocative, niche-perfumery French editorial portrait ("Portrait de Sommelier")
 * for 100% of perfumes using verified dataset accords, pyramid, concentration, seasonality, and metrics.
 */
export function generateSommelierPortrait(perfume: PerfumeDetail): string {
  const theme = getOlfactoryTheme(perfume.olfactory_family);
  const conc = CONCENTRATION_LABELS[perfume.concentration_type];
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

  const topNotes = perfume.pyramid.top.slice(0, 2).map((n) => n.name);
  const midNotes = perfume.pyramid.middle.slice(0, 2).map((n) => n.name);
  const baseNotes = perfume.pyramid.base.slice(0, 2).map((n) => n.name);

  let evolutionSentence = "";
  if (topNotes.length > 0 && baseNotes.length > 0) {
    const heartBit = midNotes.length > 0 ? `, évolue vers un cœur de ${midNotes.join(" & ")}` : "";
    evolutionSentence = ` L'ouverture s'illumine autour de ${topNotes.join(" et ")}${heartBit}, avant de s'ancrer durablement sur un fond de ${baseNotes.join(" & ")}.`;
  } else if (perfume.pyramid.flat.length >= 3) {
    const flatNames = perfume.pyramid.flat.slice(0, 3).map((n) => n.name);
    evolutionSentence = ` Sa structure linéaire révèle un dialogue continu entre ${flatNames[0]}, ${flatNames[1]} et ${flatNames[2]}.`;
  }

  const lon = perfume.community.longevity_score;
  const sil = perfume.community.sillage_score;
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
  seasonBars: { key: string; label: string; pct: number; gradient: string }[];
  dayPct: number;
  nightPct: number;
}

export function getWearingGuide(perfume: PerfumeDetail): WearingGuide {
  const sea = perfume.seasonality;
  const domSeason = sea.dominant_season;
  const domDaypart = sea.dominant_daypart;

  let occasionTitle = "Signature Polyvalente";
  let occasionSubtitle = "Équilibrée pour accompagner vos journées comme vos soirées.";

  if ((domSeason === "winter" || domSeason === "autumn") && domDaypart === "night") {
    occasionTitle = "Soirées Fraîches & Événements";
    occasionSubtitle = "S'épanouit pleinement par temps frais, dîners habillés et sorties nocturnes.";
  } else if (domSeason === "winter" || domSeason === "autumn") {
    occasionTitle = "Saisons Fraîches & Caractère";
    occasionSubtitle = "Idéal en automne et hiver pour réchauffer la silhouette avec élégance.";
  } else if (domSeason === "summer" && domDaypart === "day") {
    occasionTitle = "Éclat Solaire & Journées d'Été";
    occasionSubtitle = "Parfait sous la chaleur, au bureau comme en escapade estivale.";
  } else if (domSeason === "spring") {
    occasionTitle = "Signature de Mi-Saison";
    occasionSubtitle = "Aérien et raffiné, idéal du printemps aux débuts d'automne.";
  } else if (domDaypart === "night") {
    occasionTitle = "Sillage Nocturne & Séduction";
    occasionSubtitle = "Pensé pour marquer les esprits dès la tombée du soir.";
  }

  const sil = perfume.community.sillage_score;
  const presenceLabel =
    sil === null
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
    if (pv >= 4.0) valueLabel = "Rapport qualité-prix exceptionnel";
    else if (pv >= 3.4) valueLabel = "Très bon rapport qualité-prix";
    else if (pv >= 2.7) valueLabel = "Prix cohérent avec la qualité";
    else valueLabel = "Positionnement luxe / collector";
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

  const seasonBars = [
    {
      key: "winter",
      label: SEASON_LABELS_FR.winter,
      pct: toSeasonPct(sea.winter_pct, 25),
      gradient: "from-sky-400 to-indigo-400",
    },
    {
      key: "spring",
      label: SEASON_LABELS_FR.spring,
      pct: toSeasonPct(sea.spring_pct, 25),
      gradient: "from-emerald-400 to-teal-300",
    },
    {
      key: "summer",
      label: SEASON_LABELS_FR.summer,
      pct: toSeasonPct(sea.summer_pct, 25),
      gradient: "from-amber-300 to-yellow-200",
    },
    {
      key: "autumn",
      label: SEASON_LABELS_FR.autumn,
      pct: toSeasonPct(sea.autumn_pct, 25),
      gradient: "from-orange-500 to-amber-400",
    },
  ];

  return {
    occasionTitle,
    occasionSubtitle,
    presenceLabel,
    valueLabel,
    valueScore: pv,
    seasonBars,
    dayPct: toDayNightPct(sea.day_pct, 50),
    nightPct: toDayNightPct(sea.night_pct, 50),
  };
}

/**
 * Short sensory facet descriptor displayed inside frosted NoteCapsules.
 */
export function getNoteFacetLabel(slug: string): string {
  const s = slug.toLowerCase();
  if (/(oud|agarwood)/.test(s)) return "Bois résineux noble";
  if (/(cedar|sandal|vetiver|birch|guaiac|oak|patchouli|wood|cypress|pine)/.test(s)) {
    return "Boisé structurant";
  }
  if (/(amber|resin|benzoin|incense|olibanum|myrrh|labdanum|frankincense|balsam|ambergris|ambroxan)/.test(s)) {
    return "Baume & résine";
  }
  if (/(vanilla|tonka|caramel|praline|sugar|marshmallow|cream|milk|almond|coconut|honey)/.test(s)) {
    return "Gourmand suave";
  }
  if (/(bergamot|lemon|orange|grapefruit|mandarin|lime|yuzu|citron|neroli|citrus|petitgrain)/.test(s)) {
    return "Éclat hespéridé";
  }
  if (/(rose|jasmine|iris|violet|lavender|tuberose|ylang|orange-blossom|lily|peony|magnolia|orchid|geranium)/.test(s)) {
    return "Pétale velouté";
  }
  if (/(saffron|cinnamon|cardamom|pepper|nutmeg|clove|ginger|spice|cumin|anise|coriander)/.test(s)) {
    return "Épice vibrante";
  }
  if (/(tobacco|leather|suede|smoke)/.test(s)) return "Cuir & caractère";
  if (/(mint|basil|sage|tea|green|leaf|rosemary|thyme|marine|sea|aquatic)/.test(s)) {
    return "Souffle aromatique";
  }
  if (/(apple|pear|peach|plum|cherry|pineapple|berry|currant|raspberry|mango|fig|dates|fruity)/.test(s)) {
    return "Pulpe fruitée";
  }
  if (/(coffee|cacao|chocolate|rum|cognac|whiskey|boozy|hazelnut|pistachio)/.test(s)) {
    return "Accord torréfié";
  }
  return "Musc & transparence";
}
