import type { AppLocale } from "@/i18n/routing";
import type { OlfactoryFamily, PerfumeSummary } from "./types";
import { localizeAccord } from "./editorial";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://miratoud.com").replace(
  /\/+$/,
  ""
);

/**
 * Standard 1200x630 progressive JPEG Open Graph cards for universal preview compatibility
 * across WhatsApp, iMessage, LinkedIn, Instagram/Facebook, and X/Twitter.
 */
export const DEFAULT_OG_IMAGE = "/brand/og-mirat-oud.jpg";
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

const FAMILY_OG_IMAGES: Record<OlfactoryFamily, string> = {
  amber_oriental: "/brand/og-family-amber-oriental.jpg",
  woody_spicy: "/brand/og-family-woody-spicy.jpg",
  floral_powdery: "/brand/og-family-floral-powdery.jpg",
  fresh_citrus: "/brand/og-family-fresh-citrus.jpg",
  gourmand: "/brand/og-family-gourmand.jpg",
};

export function getFamilyOgImage(family: OlfactoryFamily): string {
  return FAMILY_OG_IMAGES[family] ?? DEFAULT_OG_IMAGE;
}

/**
 * Progressive SEO indexation cap (default 500 flagship perfumes; easily raised to
 * 5000-10000 via SITEMAP_MAX_PERFUMES env var once production VPS is live).
 */
export const SITEMAP_MAX_PERFUMES = Math.max(
  50,
  Number.parseInt(process.env.SITEMAP_MAX_PERFUMES || "500", 10) || 500
);
export const SITEMAP_PERFUMES_PER_CHUNK = 1000;

export function getSitemapChunkIds(): number[] {
  const totalChunks = Math.max(1, Math.ceil(SITEMAP_MAX_PERFUMES / SITEMAP_PERFUMES_PER_CHUNK));
  return Array.from({ length: totalChunks }, (_, idx) => idx);
}

/**
 * Builds absolute localized path (`as-needed`: FR at root `/...`, EN under `/en/...`).
 */
export function buildLocalizedPath(path: string, locale: AppLocale): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (locale === "en") {
    return normalized === "/" ? "/en" : `/en${normalized}`;
  }
  return normalized;
}

export function buildLocalizedUrl(path: string, locale: AppLocale): string {
  return `${SITE_URL}${buildLocalizedPath(path, locale)}`;
}

/**
 * Builds Next.js Metadata `alternates` object with canonical + hreflang (`fr`, `en`, `x-default`).
 */
export function buildHreflangAlternates(path: string, locale: AppLocale) {
  const frUrl = buildLocalizedUrl(path, "fr");
  const enUrl = buildLocalizedUrl(path, "en");
  return {
    canonical: locale === "en" ? enUrl : frUrl,
    languages: {
      fr: frUrl,
      en: enUrl,
      "x-default": frUrl,
    },
  };
}

export interface FamilySeoMeta {
  id: OlfactoryFamily;
  slug: string;
  labelFr: string;
  labelEn: string;
  headline: string;
  headlineEn: string;
  positioning: string;
  positioningEn: string;
  wearingAdvice: string;
  wearingAdviceEn: string;
  layeringTip: string;
  layeringTipEn: string;
  signatureNotes: string[];
  signatureNotesEn: string[];
}

export const FAMILY_SEO_MAP: Record<OlfactoryFamily, FamilySeoMeta> = {
  amber_oriental: {
    id: "amber_oriental",
    slug: "ambre-oud",
    labelFr: "Ambré & Oud",
    labelEn: "Amber & Oud",
    headline: "Parfums Ambrés & Bois d'Oud",
    headlineEn: "Amber & Oud Fragrances",
    positioning:
      "Cœur historique de la parfumerie du Golfe et des maisons orientales, la famille Ambré & Oud marie la profondeur résineuse du bois d'agar, la chaleur balsamique du labdanum et la richesse des épices nobles.",
    positioningEn:
      "At the historic heart of Gulf and Middle Eastern perfumery, the Amber & Oud family unites the resinous depth of agarwood, balsamic labdanum warmth, and rich noble spices.",
    wearingAdvice:
      "Ces créations à forte densité moléculaire s'épanouissent particulièrement par temps frais (automne et hiver) et lors des soirées habillées, où leur sillage enveloppant révèle toute sa complexité sans saturer.",
    wearingAdviceEn:
      "These high-molecular-weight compositions shine in cool weather (autumn and winter) and formal evenings, where their enveloping sillage unfolds cleanly without overwhelming.",
    layeringTip:
      "Associez une base huileuse (attar) ou un extrait ambré-oud avec une eau de parfum plus lumineuse (rose de Taïf, safran ou agrumes épicés) pour allonger la projection tout en créant une signature unique.",
    layeringTipEn:
      "Pair an amber-oud attar oil or extrait base with a brighter Eau de Parfum (Taif rose, saffron, or spiced citrus) to extend projection while crafting a signature trail.",
    signatureNotes: ["Bois d'Oud", "Ambre", "Encens", "Safran", "Benjoin", "Myrrhe"],
    signatureNotesEn: ["Agarwood (Oud)", "Amber", "Incense", "Saffron", "Benzoin", "Myrrh"],
  },
  woody_spicy: {
    id: "woody_spicy",
    slug: "boise-epice",
    labelFr: "Boisé Épicé",
    labelEn: "Woody Spicy",
    headline: "Parfums Boisés & Épicés",
    headlineEn: "Woody & Spicy Fragrances",
    positioning:
      "Structurée autour du cèdre, du bois de santal, du vétiver fumé et des épices sèches (cardamome, poivre noir, noix de muscade), la famille Boisé Épicé incarne une élégance affirmée, aussi appréciée en haute parfumerie qu'au sein des maisons orientales contemporaines.",
    positioningEn:
      "Built around cedarwood, creamy sandalwood, smoky vetiver, and dry spices (cardamom, black pepper, nutmeg), the Woody Spicy family delivers assertive elegance prized across both niche and contemporary Middle Eastern houses.",
    wearingAdvice:
      "Polyvalente de la mi-saison jusqu'à l'hiver, cette famille offre un équilibre idéal entre présence au bureau et caractère affirmé en soirée, avec une tenue particulièrement régulière sur peau et sur textile.",
    wearingAdviceEn:
      "Versatile from transitional seasons through winter, this family balances polished office presence with evening character, offering steady longevity on both skin and fabric.",
    layeringTip:
      "Superposez un boisé épicé sec sur une touche de vanille ambrée ou de cuir doux pour réchauffer le fond, ou dynamisez-le en journée avec une brume hespéridée.",
    layeringTipEn:
      "Layer a dry woody-spicy scent over warm amber vanilla or supple leather to deepen the drydown, or brighten it for daytime with a crisp citrus mist.",
    signatureNotes: ["Bois de Santal", "Cèdre", "Cardamome", "Vétiver", "Poivre Noir", "Safran"],
    signatureNotesEn: ["Sandalwood", "Cedarwood", "Cardamom", "Vetiver", "Black Pepper", "Saffron"],
  },
  floral_powdery: {
    id: "floral_powdery",
    slug: "floral-poudre",
    labelFr: "Floral Poudré",
    labelEn: "Floral Powdery",
    headline: "Parfums Floraux & Poudrés",
    headlineEn: "Floral & Powdery Fragrances",
    positioning:
      "De la rose de Taïf veloutée au jasmin sambac en passant par l'iris noble et les muscs blancs soyeux, la famille Floral Poudré revisite les bouquets intemporels avec une sophistication lumineuse et une texture coton sur peau.",
    positioningEn:
      "From velvety Taif rose and jasmine sambac to noble iris and silky white musks, the Floral Powdery family reimagines timeless bouquets with luminous sophistication and a soft skin-like texture.",
    wearingAdvice:
      "Idéale au printemps, lors des journées lumineuses et des occasions élégantes, cette famille combine fraîcheur pétale en tête et douceur musquée en fond pour un sillage raffiné jamais entêtant.",
    wearingAdviceEn:
      "Ideal in spring, bright days, and dressy occasions, this family balances airy petal freshness up top with soft musky comfort in the base for a refined, never cloying trail.",
    layeringTip:
      "Un floral poudré à la rose ou au musc blanc forme un duo remarquable au-dessus d'une base ambrée-oud ou santal : la rose adoucit les résines tandis que le bois prolonge la tenue.",
    layeringTipEn:
      "A rose or white-musk floral pairs effortlessly over an amber-oud or sandalwood base: petals soften the resins while dense woods extend wear time.",
    signatureNotes: ["Rose de Taïf", "Iris", "Musc Blanc", "Jasmin", "Fleur d'Oranger", "Violette"],
    signatureNotesEn: ["Taif Rose", "Iris", "White Musk", "Jasmine", "Orange Blossom", "Violet"],
  },
  fresh_citrus: {
    id: "fresh_citrus",
    slug: "frais-hesperide",
    labelFr: "Frais Hespéridé",
    labelEn: "Fresh Citrus",
    headline: "Parfums Frais & Hespéridés",
    headlineEn: "Fresh & Citrus Fragrances",
    positioning:
      "Portée par la bergamote cristalline, le pamplemousse, le néroli, les herbes aromatiques et les facettes minérales ou marines, la famille Frais Hespéridé privilégie l'éclat immédiat et la vivacité aérienne.",
    positioningEn:
      "Driven by crystalline bergamot, grapefruit, neroli, aromatic herbs, and mineral or marine facets, the Fresh Citrus family prioritizes immediate sparkle and effortless lift.",
    wearingAdvice:
      "Compagne naturelle du printemps et de l'été, elle excelle en journée par températures chaudes. Ses molécules de tête étant plus volatiles, privilégiez les concentrations Eau de Parfum ou Extrait enrichies d'ambroxan ou de musc en fond pour maximiser la tenue.",
    wearingAdviceEn:
      "A natural companion for spring and summer daytime heat. Because citrus top notes are highly volatile, opt for Eau de Parfum or Extrait concentrations anchored by ambroxan or musk for stronger staying power.",
    layeringTip:
      "Utilisez un parfum frais hespéridé en seconde couche (couche supérieure) au-dessus d'une base boisée ou musquée : les agrumes apportent l'éclat d'ouverture pendant que la base fixe le sillage.",
    layeringTipEn:
      "Apply a fresh citrus fragrance as the top layer over a woody or musky base: citrus lifts the opening while heavier fixatives lock in longevity.",
    signatureNotes: ["Bergamote", "Agrumes", "Néroli", "Ambroxan", "Lavande", "Notes Marines"],
    signatureNotesEn: ["Bergamot", "Citrus", "Neroli", "Ambroxan", "Lavender", "Marine Notes"],
  },
  gourmand: {
    id: "gourmand",
    slug: "gourmand-vanille",
    labelFr: "Gourmand & Vanille",
    labelEn: "Gourmand & Vanilla",
    headline: "Parfums Gourmands & Vanille",
    headlineEn: "Gourmand & Vanilla Fragrances",
    positioning:
      "Érigée en phénomène mondial par les maisons orientales récentes, la famille Gourmand & Vanille sublime la gousse de vanille bourbon, la fève tonka, la praline ambrée, la cannelle et le café torréfié dans des sillages addictifs et généreux.",
    positioningEn:
      "Turned into a global phenomenon by modern Middle Eastern houses, the Gourmand & Vanilla family elevates Bourbon vanilla bean, tonka bean, amber praline, cinnamon, and roasted coffee into rich, addictive trails.",
    wearingAdvice:
      "Grâce à la faible volatilité de la vanilline et de la coumarine (fève tonka), ces fragrances affichent souvent une tenue remarquable en automne, en hiver et lors des sorties nocturnes.",
    wearingAdviceEn:
      "Thanks to the low volatility of vanillin and coumarin (tonka bean), these fragrances routinely deliver standout longevity through autumn, winter, and cool evenings.",
    layeringTip:
      "Pour éviter un rendu trop sucré, mariez un gourmand vanillé avec un boisé fumé, un cuir sec ou une note d'oud résineux : le contraste boisé-épicé équilibre la douceur et renforce la profondeur.",
    layeringTipEn:
      "To prevent excessive sweetness, pair a vanilla gourmand with smoky woods, dry leather, or resinous oud: the woody-spicy contrast balances sugar and amplifies depth.",
    signatureNotes: ["Vanille Bourbon", "Fève Tonka", "Praline", "Cannelle", "Café", "Caramel"],
    signatureNotesEn: ["Bourbon Vanilla", "Tonka Bean", "Praline", "Cinnamon", "Coffee", "Caramel"],
  },
};

export const FAMILY_SEO_LIST: FamilySeoMeta[] = Object.values(FAMILY_SEO_MAP);

export function getFamilySlug(family: OlfactoryFamily): string {
  return FAMILY_SEO_MAP[family]?.slug ?? "ambre-oud";
}

export function getFamilySeoBySlug(slug: string): FamilySeoMeta | null {
  const normalized = slug.trim().toLowerCase();
  const bySlug = FAMILY_SEO_LIST.find((f) => f.slug === normalized);
  if (bySlug) return bySlug;
  if (normalized in FAMILY_SEO_MAP) {
    return FAMILY_SEO_MAP[normalized as OlfactoryFamily];
  }
  return null;
}

export function slugifyBrand(brand: string): string {
  return brand
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function unslugifyBrand(slug: string): string {
  return slug
    .trim()
    .replace(/-/g, " ")
    .replace(/\s+/g, " ");
}

export function extractTopAccordsFr(
  items: PerfumeSummary[],
  max = 6,
  locale: AppLocale = "fr"
): string[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const acc of item.top_accords || []) {
      const key = acc.trim().toLowerCase();
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([acc]) => localizeAccord(acc, locale));
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>,
  locale: AppLocale = "fr"
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith("http")
        ? item.path
        : buildLocalizedUrl(item.path, locale),
    })),
  };
}

export function buildFaqJsonLd(
  faqs: Array<{ question: string; answer: string }>
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

/**
 * Serializes JSON-LD safely for inline `<script type="application/ld+json">` tags,
 * escaping `<`, `>`, and `&` to prevent `</script>` breakout / XSS (OWASP / Next.js guidance).
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export function formatLongevityFr(
  score: number | null | undefined,
  locale: AppLocale = "fr"
): string {
  if (locale === "en") {
    if (score === null || score === undefined) return "moderate to long-lasting";
    if (score >= 4.0) return `very long-lasting (${score.toFixed(1)}/5, around 8–12h+)`;
    if (score >= 3.4) return `long-lasting (${score.toFixed(1)}/5, around 6–9h)`;
    if (score >= 2.8) return `moderate to good (${score.toFixed(1)}/5, around 4–6h)`;
    return `light to moderate (${score.toFixed(1)}/5, around 2–4h)`;
  }
  if (score === null || score === undefined) return "modérée à longue";
  if (score >= 4.0) return `très longue (${score.toFixed(1)}/5, soit 8 à 12 h+)`;
  if (score >= 3.4) return `longue (${score.toFixed(1)}/5, soit 6 à 9 h)`;
  if (score >= 2.8) return `modérée à bonne (${score.toFixed(1)}/5, soit 4 à 6 h)`;
  return `légère à modérée (${score.toFixed(1)}/5, soit 2 à 4 h)`;
}
