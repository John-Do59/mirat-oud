import type { OlfactoryFamily, PerfumeSummary } from "./types";
import { translateAccordFr } from "./editorial";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://miratoud.com").replace(
  /\/+$/,
  ""
);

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

export interface FamilySeoMeta {
  id: OlfactoryFamily;
  slug: string;
  labelFr: string;
  headline: string;
  positioning: string;
  wearingAdvice: string;
  layeringTip: string;
  signatureNotes: string[];
}

export const FAMILY_SEO_MAP: Record<OlfactoryFamily, FamilySeoMeta> = {
  amber_oriental: {
    id: "amber_oriental",
    slug: "ambre-oud",
    labelFr: "Ambré & Oud",
    headline: "Parfums Ambrés & Bois d'Oud",
    positioning:
      "Cœur historique de la parfumerie du Golfe et des maisons orientales, la famille Ambré & Oud marie la profondeur résineuse du bois d'agar, la chaleur balsamique du labdanum et la richesse des épices nobles.",
    wearingAdvice:
      "Ces créations à forte densité moléculaire s'épanouissent particulièrement par temps frais (automne et hiver) et lors des soirées habillées, où leur sillage enveloppant révèle toute sa complexité sans saturer.",
    layeringTip:
      "Associez une base huileuse (attar) ou un extrait ambré-oud avec une eau de parfum plus lumineuse (rose de Taïf, safran ou agrumes épicés) pour allonger la projection tout en créant une signature unique.",
    signatureNotes: ["Bois d'Oud", "Ambre", "Encens", "Safran", "Benjoin", "Myrrhe"],
  },
  woody_spicy: {
    id: "woody_spicy",
    slug: "boise-epice",
    labelFr: "Boisé Épicé",
    headline: "Parfums Boisés & Épicés",
    positioning:
      "Structurée autour du cèdre, du bois de santal, du vétiver fumé et des épices sèches (cardamome, poivre noir, noix de muscade), la famille Boisé Épicé incarne une élégance affirmée, aussi appréciée en haute parfumerie qu'au sein des maisons orientales contemporaines.",
    wearingAdvice:
      "Polyvalente de la mi-saison jusqu'à l'hiver, cette famille offre un équilibre idéal entre présence au bureau et caractère affirmé en soirée, avec une tenue particulièrement régulière sur peau et sur textile.",
    layeringTip:
      "Superposez un boisé épicé sec sur une touche de vanille ambrée ou de cuir doux pour réchauffer le fond, ou dynamisez-le en journée avec une brume hespéridée.",
    signatureNotes: ["Bois de Santal", "Cèdre", "Cardamome", "Vétiver", "Poivre Noir", "Safran"],
  },
  floral_powdery: {
    id: "floral_powdery",
    slug: "floral-poudre",
    labelFr: "Floral Poudré",
    headline: "Parfums Floraux & Poudrés",
    positioning:
      "De la rose de Taïf veloutée au jasmin sambac en passant par l'iris noble et les muscs blancs soyeux, la famille Floral Poudré revisite les bouquets intemporels avec une sophistication lumineuse et une texture coton sur peau.",
    wearingAdvice:
      "Idéale au printemps, lors des journées lumineuses et des occasions élégantes, cette famille combine fraîcheur pétale en tête et douceur musquée en fond pour un sillage raffiné jamais entêtant.",
    layeringTip:
      "Un floral poudré à la rose ou au musc blanc forme un duo remarquable au-dessus d'une base ambrée-oud ou santal : la rose adoucit les résines tandis que le bois prolonge la tenue.",
    signatureNotes: ["Rose de Taïf", "Iris", "Musc Blanc", "Jasmin", "Fleur d'Oranger", "Violette"],
  },
  fresh_citrus: {
    id: "fresh_citrus",
    slug: "frais-hesperide",
    labelFr: "Frais Hespéridé",
    headline: "Parfums Frais & Hespéridés",
    positioning:
      "Portée par la bergamote cristalline, le pamplemousse, le néroli, les herbes aromatiques et les facettes minérales ou marines, la famille Frais Hespéridé privilégie l'éclat immédiat et la vivacité aérienne.",
    wearingAdvice:
      "Compagne naturelle du printemps et de l'été, elle excelle en journée par températures chaudes. Ses molécules de tête étant plus volatiles, privilégiez les concentrations Eau de Parfum ou Extrait enrichies d'ambroxan ou de musc en fond pour maximiser la tenue.",
    layeringTip:
      "Utilisez un parfum frais hespéridé en seconde couche (couche supérieure) au-dessus d'une base boisée ou musquée : les agrumes apportent l'éclat d'ouverture pendant que la base fixe le sillage.",
    signatureNotes: ["Bergamote", "Agrumes", "Néroli", "Ambroxan", "Lavande", "Notes Marines"],
  },
  gourmand: {
    id: "gourmand",
    slug: "gourmand-vanille",
    labelFr: "Gourmand & Vanille",
    headline: "Parfums Gourmands & Vanille",
    positioning:
      "Érigée en phénomène mondial par les maisons orientales récentes, la famille Gourmand & Vanille sublime la gousse de vanille bourbon, la fève tonka, la praline ambrée, la cannelle et le café torréfié dans des sillages addictifs et généreux.",
    wearingAdvice:
      "Grâce à la faible volatilité de la vanilline et de la coumarine (fève tonka), ces fragrances affichent souvent une tenue remarquable en automne, en hiver et lors des sorties nocturnes.",
    layeringTip:
      "Pour éviter un rendu trop sucré, mariez un gourmand vanillé avec un boisé fumé, un cuir sec ou une note d'oud résineux : le contraste boisé-épicé équilibre la douceur et renforce la profondeur.",
    signatureNotes: ["Vanille Bourbon", "Fève Tonka", "Praline", "Cannelle", "Café", "Caramel"],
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

export function extractTopAccordsFr(items: PerfumeSummary[], max = 6): string[] {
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
    .map(([acc]) => translateAccordFr(acc));
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith("http") ? item.path : `${SITE_URL}${item.path}`,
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

export function formatLongevityFr(score: number | null | undefined): string {
  if (score === null || score === undefined) return "modérée à longue";
  if (score >= 4.0) return `très longue (${score.toFixed(1)}/5, soit 8 à 12 h+)`;
  if (score >= 3.4) return `longue (${score.toFixed(1)}/5, soit 6 à 9 h)`;
  if (score >= 2.8) return `modérée à bonne (${score.toFixed(1)}/5, soit 4 à 6 h)`;
  return `légère à modérée (${score.toFixed(1)}/5, soit 2 à 4 h)`;
}
