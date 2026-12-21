"use client";

import React, { useState } from "react";
import { useLocale } from "next-intl";
import type { AppLocale } from "@/i18n/routing";
import type { NoteItem } from "@/lib/types";
import { getNoteFacetLabel } from "@/lib/editorial";

interface NoteCapsuleProps {
  note: NoteItem;
  tier?: "top" | "middle" | "base" | "flat";
  showWeight?: boolean;
}

type IngredientVisualKind =
  | "oud_wood"
  | "amber_resin"
  | "vanilla_sweet"
  | "citrus"
  | "rose_floral"
  | "saffron_spice"
  | "green_herb"
  | "fruity"
  | "musk_crystal"
  | "coffee_gourmand";

function classifyIngredientVisual(slug: string): IngredientVisualKind {
  const s = slug.toLowerCase();
  if (/(oud|agarwood|wood|cedar|sandal|vetiver|birch|guaiac|oak|moss|patchouli|pine|cypress|cypress)/.test(s)) {
    return "oud_wood";
  }
  if (/(amber|resin|benzoin|incense|olibanum|myrrh|labdanum|frankincense|balsam|ambergris|ambroxan|honey|beeswax)/.test(s)) {
    return "amber_resin";
  }
  if (/(vanilla|tonka|caramel|praline|sugar|marshmallow|cream|milk|almond|coconut|coumarin)/.test(s)) {
    return "vanilla_sweet";
  }
  if (/(bergamot|lemon|orange|grapefruit|mandarin|lime|yuzu|citron|neroli|citrus|petitgrain)/.test(s)) {
    return "citrus";
  }
  if (/(rose|jasmine|iris|violet|lavender|tuberose|ylang|orange-blossom|lily|peony|magnolia|orchid|geranium|flower|floral)/.test(s)) {
    return "rose_floral";
  }
  if (/(saffron|cinnamon|cardamom|pepper|nutmeg|clove|ginger|spice|cumin|anise|licorice|coriander|tobacco|leather)/.test(s)) {
    return "saffron_spice";
  }
  if (/(mint|basil|sage|tea|green|leaf|grass|rosemary|thyme|eucalyptus|pine|fig-leaf|marine|sea|water|aquatic)/.test(s)) {
    return "green_herb";
  }
  if (/(apple|pear|peach|plum|cherry|pineapple|berry|currant|raspberry|mango|passion|fig|pomegranate|lychee|fruity)/.test(s)) {
    return "fruity";
  }
  if (/(coffee|cacao|chocolate|rum|cognac|whiskey|boozy|hazelnut|pistachio|chestnut)/.test(s)) {
    return "coffee_gourmand";
  }
  return "musk_crystal";
}

function FloatingIngredientArtwork({ slug }: { slug: string }) {
  const kind = classifyIngredientVisual(slug);

  switch (kind) {
    case "oud_wood":
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-[0_6px_12px_rgba(217,119,6,0.45)]" fill="none">
          <path d="M12 46C18 32 30 20 50 14C53 20 50 32 38 42C28 50 18 52 12 46Z" fill="url(#oudGrad)" stroke="#FDE68A" strokeOpacity="0.45" strokeWidth="1.2" />
          <path d="M18 42C26 33 35 25 46 20" stroke="#FBBF24" strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M23 45C31 38 39 31 46 27" stroke="#78350F" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="45" cy="18" r="2.2" fill="#FEF3C7" />
          <defs>
            <linearGradient id="oudGrad" x1="12" y1="48" x2="52" y2="14" gradientUnits="userSpaceOnUse">
              <stop stopColor="#451A03" />
              <stop offset="0.55" stopColor="#92400E" />
              <stop offset="1" stopColor="#D97706" />
            </linearGradient>
          </defs>
        </svg>
      );
    case "amber_resin":
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-[0_6px_14px_rgba(251,191,36,0.5)]" fill="none">
          <path d="M32 10C32 10 16 26 16 38C16 46.8 23.2 54 32 54C40.8 54 48 46.8 48 38C48 26 32 10 32 10Z" fill="url(#ambGrad)" stroke="#FEF3C7" strokeOpacity="0.55" strokeWidth="1.2" />
          <ellipse cx="26" cy="34" rx="3.5" ry="7" transform="rotate(-18 26 34)" fill="#FEF3C7" fillOpacity="0.55" />
          <circle cx="36" cy="42" r="3" fill="#FDE68A" fillOpacity="0.4" />
          <defs>
            <radialGradient id="ambGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(27 28) rotate(52) scale(34)">
              <stop stopColor="#FEF08A" />
              <stop offset="0.45" stopColor="#F59E0B" />
              <stop offset="1" stopColor="#78350F" />
            </radialGradient>
          </defs>
        </svg>
      );
    case "citrus":
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-[0_6px_14px_rgba(56,189,248,0.4)]" fill="none">
          <circle cx="32" cy="32" r="21" fill="url(#citGrad)" stroke="#FEF08A" strokeWidth="2" />
          <circle cx="32" cy="32" r="17" stroke="#FFFBEB" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="3 2" />
          <path d="M32 15V49M15 32H49M20 20L44 44M44 20L20 44" stroke="#FFFBEB" strokeOpacity="0.65" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="3" fill="#FEF9C3" />
          <defs>
            <radialGradient id="citGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(26 24) rotate(48) scale(34)">
              <stop stopColor="#FEF08A" />
              <stop offset="0.55" stopColor="#84CC16" />
              <stop offset="1" stopColor="#15803D" />
            </radialGradient>
          </defs>
        </svg>
      );
    case "rose_floral":
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-[0_6px_14px_rgba(232,121,249,0.45)]" fill="none">
          <circle cx="32" cy="24" r="11" fill="#EC4899" fillOpacity="0.65" />
          <circle cx="23" cy="34" r="11" fill="#C026D3" fillOpacity="0.6" />
          <circle cx="41" cy="34" r="11" fill="#F472B6" fillOpacity="0.65" />
          <circle cx="32" cy="38" r="11" fill="#BE185D" fillOpacity="0.7" />
          <circle cx="32" cy="32" r="7.5" fill="url(#roseCore)" stroke="#FCE7F3" strokeOpacity="0.7" strokeWidth="1" />
          <defs>
            <radialGradient id="roseCore" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(30 29) scale(12)">
              <stop stopColor="#FDF2F8" />
              <stop offset="0.6" stopColor="#F472B6" />
              <stop offset="1" stopColor="#831843" />
            </radialGradient>
          </defs>
        </svg>
      );
    case "saffron_spice":
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-[0_6px_14px_rgba(234,88,12,0.5)]" fill="none">
          <path d="M18 50C24 38 26 26 22 14" stroke="#EA580C" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M32 52C32 38 34 24 36 12" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M46 50C40 38 40 26 46 16" stroke="#DC2626" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="22" cy="14" r="3" fill="#FDE047" />
          <circle cx="36" cy="12" r="3.4" fill="#FEF08A" />
          <circle cx="46" cy="16" r="2.8" fill="#FB923C" />
        </svg>
      );
    case "vanilla_sweet":
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-[0_6px_14px_rgba(253,186,116,0.45)]" fill="none">
          <path d="M16 48C26 42 38 28 48 14" stroke="#78350F" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M22 50C32 43 42 32 51 20" stroke="#92400E" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="28" cy="24" r="9" fill="#FEF3C7" fillOpacity="0.88" />
          <circle cx="28" cy="24" r="3.5" fill="#F59E0B" />
        </svg>
      );
    case "green_herb":
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-[0_6px_14px_rgba(52,211,153,0.4)]" fill="none">
          <path d="M16 48C18 26 32 14 50 14C48 34 36 48 16 48Z" fill="url(#leafGrad)" stroke="#A7F3D0" strokeOpacity="0.6" strokeWidth="1.2" />
          <path d="M16 48L46 18" stroke="#ECFDF5" strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round" />
          <defs>
            <linearGradient id="leafGrad" x1="16" y1="48" x2="50" y2="14" gradientUnits="userSpaceOnUse">
              <stop stopColor="#065F46" />
              <stop offset="0.6" stopColor="#10B981" />
              <stop offset="1" stopColor="#6EE7B7" />
            </linearGradient>
          </defs>
        </svg>
      );
    case "fruity":
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-[0_6px_14px_rgba(251,113,133,0.45)]" fill="none">
          <circle cx="32" cy="36" r="17" fill="url(#fruitGrad)" stroke="#FFE4E6" strokeOpacity="0.5" strokeWidth="1.2" />
          <path d="M32 19C32 13 38 10 42 11C41 16 37 19 32 19Z" fill="#34D399" />
          <ellipse cx="26" cy="31" rx="3" ry="5.5" transform="rotate(-20 26 31)" fill="#FFF1F2" fillOpacity="0.55" />
          <defs>
            <radialGradient id="fruitGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(26 28) scale(28)">
              <stop stopColor="#FDA4AF" />
              <stop offset="0.55" stopColor="#E11D48" />
              <stop offset="1" stopColor="#881337" />
            </radialGradient>
          </defs>
        </svg>
      );
    case "coffee_gourmand":
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-[0_6px_14px_rgba(180,83,9,0.5)]" fill="none">
          <ellipse cx="32" cy="32" rx="15" ry="20" transform="rotate(24 32 32)" fill="url(#cofGrad)" stroke="#FDBA74" strokeOpacity="0.45" strokeWidth="1.2" />
          <path d="M39 16C34 26 30 38 25 48" stroke="#291205" strokeWidth="2.4" strokeLinecap="round" />
          <defs>
            <linearGradient id="cofGrad" x1="18" y1="16" x2="46" y2="48" gradientUnits="userSpaceOnUse">
              <stop stopColor="#92400E" />
              <stop offset="1" stopColor="#3B1A08" />
            </linearGradient>
          </defs>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-[0_6px_14px_rgba(226,232,240,0.35)]" fill="none">
          <polygon points="32,10 50,26 42,52 22,52 14,26" fill="url(#muskGrad)" stroke="#F8FAFC" strokeOpacity="0.6" strokeWidth="1.2" />
          <polygon points="32,10 42,52 22,52" fill="#FFFFFF" fillOpacity="0.16" />
          <defs>
            <linearGradient id="muskGrad" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F8FAFC" stopOpacity="0.85" />
              <stop offset="0.55" stopColor="#94A3B8" stopOpacity="0.65" />
              <stop offset="1" stopColor="#334155" stopOpacity="0.85" />
            </linearGradient>
          </defs>
        </svg>
      );
  }
}

const TIER_RING: Record<string, string> = {
  top: "hover:border-sky-300/40",
  middle: "hover:border-fuchsia-300/40",
  base: "hover:border-amber-300/45",
  flat: "hover:border-white/30",
};

/**
 * Maps any of the 2,582 catalog note slugs to our 14 curated haute parfumerie
 * transparent-background studio macro WebP cutouts (zero 404s, uniform luxury lighting).
 */
function resolveStudioIngredientPath(slug: string): string | null {
  const s = slug.toLowerCase();

  if (/(oud|agarwood|akigalawood|ebony|palisander)/.test(s)) return "/ingredients/oud.webp";
  if (/(amber|ambroxan|labdanum|benzoin|myrrh|balsam|resin|honey|beeswax)/.test(s)) {
    return "/ingredients/amber.webp";
  }
  if (/(vanilla|coumarin|marshmallow|caramel|praline|sugar|cream|milk)/.test(s)) {
    return "/ingredients/vanilla.webp";
  }
  if (/(saffron|pink-pepper|black-pepper|pepper|ginger|chili)/.test(s)) {
    return "/ingredients/saffron.webp";
  }
  if (/(rose|peony|geranium|hibiscus|magnolia|camellia)/.test(s)) return "/ingredients/rose.webp";
  if (/(bergamot|lemon|lime|citron|yuzu|grapefruit|mandarin|orange|citrus|petitgrain)/.test(s)) {
    return "/ingredients/bergamot.webp";
  }
  if (/(cinnamon|nutmeg|clove|anise|caraway|cumin|spic)/.test(s)) return "/ingredients/cinnamon.webp";
  if (/(cardamom|coriander|juniper|pistachio|fennel|sage|basil|mint|herbal|green)/.test(s)) {
    return "/ingredients/cardamom.webp";
  }
  if (/(tonka|cacao|chocolate|coffee|hazelnut|almond|date|dried-fruit|chestnut)/.test(s)) {
    return "/ingredients/tonka-bean.webp";
  }
  if (/(incense|olibanum|frankincense|elemi|opoponax|smoke|copal)/.test(s)) {
    return "/ingredients/incense.webp";
  }
  if (/(sandalwood|cedar|guaiac|birch|cashmeran|wood|cypress|vetiver|pine|fir)/.test(s)) {
    return "/ingredients/sandalwood.webp";
  }
  if (/(tobacco|leather|suede|patchouli|oakmoss|moss)/.test(s)) return "/ingredients/tobacco.webp";
  if (/(jasmine|orange-blossom|neroli|tuberose|gardenia|lily|ylang|iris|violet|lavender|mahonial|floral|blossom)/.test(s)) {
    return "/ingredients/jasmine.webp";
  }
  if (/(musk|cashmere|cotton|powdery|ambrette|iso-e|hedione|aldehyde)/.test(s)) {
    return "/ingredients/musk.webp";
  }

  return null;
}

const VERIFIED_STUDIO_ASSETS = new Set([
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
]);

/**
 * Frosted glass capsule containing a floating transparent-background studio macro ingredient visual.
 * Uses canonical French taxonomy metadata from the catalog API with zero-404 verified studio cutouts.
 */
export function NoteCapsule({ note, tier = "base", showWeight = true }: NoteCapsuleProps) {
  const locale = useLocale() as AppLocale;
  const [imgFailed, setImgFailed] = useState(false);
  const facet =
    locale === "en"
      ? getNoteFacetLabel(note.slug, "en")
      : note.facet_fr || getNoteFacetLabel(note.slug, "fr");
  const resolvedSrc =
    note.asset_path && VERIFIED_STUDIO_ASSETS.has(note.asset_path)
      ? note.asset_path
      : resolveStudioIngredientPath(note.slug);
  // Use native English DuckDB note name when locale === "en"
  const displayName =
    locale === "en"
      ? note.name
      : note.label_fr && note.label_fr !== note.name
        ? note.label_fr
        : note.name;
  const subLabel =
    locale === "fr" && note.label_fr && note.label_fr.toLowerCase() !== note.name.toLowerCase()
      ? `${note.name} • ${facet}`
      : facet;

  return (
    <div
      className={`glass-capsule group flex flex-col items-center justify-between rounded-2xl px-3.5 py-4 text-center transition-all duration-300 hover:-translate-y-1.5 ${TIER_RING[tier]}`}
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        {/* Soft warm ambient back-glow inside the frosted capsule */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 rounded-full blur-lg transition-opacity duration-300 group-hover:opacity-100 opacity-60"
          style={{
            backgroundColor: note.orb_color_hex ? `${note.orb_color_hex}22` : "rgba(252,211,77,0.08)",
          }}
        />
        {resolvedSrc && !imgFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resolvedSrc}
            alt={displayName}
            width={64}
            height={64}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="relative z-10 h-15 w-15 object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.72)] transition-transform duration-300 group-hover:scale-110"
          />
        ) : (
          <div className="relative z-10 transition-transform duration-300 group-hover:scale-110">
            <FloatingIngredientArtwork slug={note.slug} />
          </div>
        )}
      </div>

      <div className="mt-2 space-y-0.5">
        <span className="block text-xs font-semibold leading-tight text-slate-100 line-clamp-2">
          {displayName}
        </span>
        <span className="block text-[10px] italic text-slate-400/90 line-clamp-1" title={subLabel}>
          {facet}
        </span>
      </div>

      {showWeight && note.weight > 0 && (
        <div className="mt-2.5 w-full">
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500/80 via-amber-300 to-amber-100"
              style={{ width: `${Math.max(14, Math.min(100, note.weight))}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
