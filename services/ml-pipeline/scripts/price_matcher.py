"""Brick 2: Conservative e-commerce price normalization and matching for Mir'at Oud.

Strict quality guardrails:
  - Rejects counterfeit / unbranded / obfuscated listings (`AS SHOW`, `Unbranded`, `A-v-entus`, etc.)
  - Rejects samples, decants, minis, travel sprays (< 25 ml), gift sets, lotions, empty bottles
  - Normalizes volumes (`ml` & `fl oz`) and currencies (`fx_rates.json`) to EUR and EUR/100ml
  - Requires exact canonical brand match + high-confidence title similarity (>= 0.88)
  - Filters outliers with IQR when multiple listings match
  - NEVER fabricates or imputes prices for unmatched perfumes (remains NULL / `none`)
"""

from __future__ import annotations

import json
import logging
import re
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from config import FX_RATES_PATH, RAW_HF_10ML_DIR

logger = logging.getLogger("mirat_oud.price_matcher")

_WS_RE = re.compile(r"\s+")
_NON_ALNUM_RE = re.compile(r"[^a-z0-9\s]+")

BLOCKED_BRANDS: frozenset[str] = frozenset(
    {
        "",
        "unbranded",
        "as show",
        "as shown",
        "generic",
        "none",
        "n/a",
        "na",
        "unknown",
        "multiple brands",
        "various",
        "brand",
        "cologne",
        "perfume",
        "fragrance",
        "fragrances",
        "eau de parfum",
        "eau de toilette",
        "does not apply",
        "no brand",
        "handmade",
        "branded",
        "custom",
        "inspired",
        "dupe",
        "clone",
        "replica",
        "luxury",
        "men",
        "women",
        "unisex",
        "gift",
        "authentic",
        "usa",
    }
)

# Brand synonym table mapping common retail variations to a single matching key
BRAND_ALIASES: dict[str, str] = {
    "christian dior": "dior",
    "dior": "dior",
    "ysl": "yves saint laurent",
    "yves saint laurent": "yves saint laurent",
    "armani": "giorgio armani",
    "giorgio armani": "giorgio armani",
    "emporio armani": "giorgio armani",
    "jpg": "jean paul gaultier",
    "jean paul gaultier": "jean paul gaultier",
    "paco rabanne": "rabanne",
    "rabanne": "rabanne",
    "pdm": "parfums de marly",
    "parfums de marly": "parfums de marly",
    "mfk": "maison francis kurkdjian",
    "maison francis kurkdjian": "maison francis kurkdjian",
    "maison margiela": "maison martin margiela",
    "maison martin margiela": "maison martin margiela",
    "d&g": "dolce gabbana",
    "dolce & gabbana": "dolce gabbana",
    "dolce and gabbana": "dolce gabbana",
    "dolce&gabbana": "dolce gabbana",
    "ck": "calvin klein",
    "calvin klein": "calvin klein",
    "ch": "carolina herrera",
    "carolina herrera": "carolina herrera",
    "v&r": "viktor rolf",
    "viktor & rolf": "viktor rolf",
    "viktor&rolf": "viktor rolf",
    "bvlgari": "bvlgari",
    "bulgari": "bvlgari",
    "hugo boss": "hugo boss",
    "boss": "hugo boss",
    "mont blanc": "montblanc",
    "montblanc": "montblanc",
    "lattafa": "lattafa",
    "lattafa perfumes": "lattafa",
    "lattafa pride": "lattafa",
    "al haramain": "al haramain",
    "al haramain perfumes": "al haramain",
    "maison alhambra": "maison alhambra",
    "alhambra": "maison alhambra",
    "afnan": "afnan",
    "afnan perfumes": "afnan",
    "armaf": "armaf",
    "rasasi": "rasasi",
    "swiss arabian": "swiss arabian",
    "ajmal": "ajmal",
    "khadlaj": "khadlaj",
    "khadlaj perfumes": "khadlaj",
    "paris corner": "paris corner",
    "fragrance world": "fragrance world",
    "french avenue": "french avenue",
    "zimaya": "zimaya",
    "ard al zaafaran": "ard al zaafaran",
    "riiffs": "riiffs",
    "riiffs perfumes": "riiffs",
    "al rehab": "al rehab",
    "al-rehab": "al rehab",
    "alrehab perfumes": "al rehab",
    "arabian oud": "arabian oud",
    "kayali": "kayali",
    "kayali fragrances": "kayali",
    "kilian": "by kilian",
    "by kilian": "by kilian",
    "initio": "initio parfums prives",
    "initio parfums prives": "initio parfums prives",
    "xerjoff": "xerjoff",
    "creed": "creed",
    "tom ford": "tom ford",
    "chanel": "chanel",
    "guerlain": "guerlain",
    "givenchy": "givenchy",
    "versace": "versace",
    "prada": "prada",
    "valentino": "valentino",
    "burberry": "burberry",
    "azzaro": "azzaro",
    "mugler": "mugler",
    "thierry mugler": "mugler",
    "lancome": "lancome",
    "gucci": "gucci",
    "hermes": "hermes",
    "jo malone": "jo malone london",
    "jo malone london": "jo malone london",
    "diptyque": "diptyque",
    "byredo": "byredo",
    "le labo": "le labo",
    "mancera": "mancera",
    "montale": "montale",
    "amouage": "amouage",
    "louis vuitton": "louis vuitton",
    "nishane": "nishane",
    "memo paris": "memo paris",
    "ex nihilo": "ex nihilo",
    "maison crivelli": "maison crivelli",
    "giardini di toscana": "giardini di toscana",
    "penhaligons": "penhaligon s",
    "penhaligon's": "penhaligon s",
    "kayali": "kayali",
    "montale": "montale",
    "nishane": "nishane",
    "amouage": "amouage",
    "penhaligons": "penhaligons",
    "penhaligon's": "penhaligons",
    "acqua di parma": "acqua di parma",
    "narciso rodriguez": "narciso rodriguez",
    "issey miyake": "issey miyake",
    "kenzo": "kenzo",
    "ralph lauren": "ralph lauren",
    "coach": "coach",
    "jimmy choo": "jimmy choo",
    "marc jacobs": "marc jacobs",
    "ariana grande": "ariana grande",
    "billie eilish": "billie eilish",
    "victoria's secret": "victorias secret",
    "victorias secret": "victorias secret",
}

_BRAND_SUFFIX_RE = re.compile(
    r"\b(perfumes?|parfums?|fragrances?|cosmetics?|beauty|beaute|london|paris|ny|new york)\b",
    re.I,
)

# Counterfeit obfuscation & non-full-bottle listing exclusion patterns
OBFUSCATED_TITLE_RE = re.compile(
    r"(?:[a-z]-[a-z]-[a-z]{2,}|\bcol-ogne\b|\bper-fume\b|\bfra-grance\b|de-marly|a-v-entus)",
    re.I,
)

EXCLUDED_LISTING_RE = re.compile(
    r"\b("
    r"sample|samples|sampler|decant|decants|vial|vials|miniature|mini|minis|"
    r"travel\s*size|travel\s*spray|pocket\s*spray|purse\s*spray|discovery\s*set|"
    r"gift\s*set|coffret|bundle|\bset\b|\bkit\b|\bduo\b|\btrio\b|lot\s*of|"
    r"body\s*lotion|lotion|body\s*cream|shower\s*gel|body\s*wash|deodorant|"
    r"after\s*shave|aftershave|shaving|soap|candle|hair\s*mist|body\s*mist|body\s*spray|"
    r"empty\s*bottle|box\s*only|cap\s*only|no\s*box\s*cap|atomizer|refillable\s*vial|"
    r"oil\s*impression|inspired\s*by|type\s*oil|roll\s*on|rollerball|\d+\s*pcs"
    r")\b",
    re.I,
)

_ML_RE = re.compile(r"(\d+(?:\.\d+)?)\s*ml\b", re.I)
_OZ_RE = re.compile(r"(\d+(?:\.\d+)?)\s*(?:fl\.?\s*)?oz\b", re.I)
_UPC_RE = re.compile(r"\b\d{7,14}\b")

_CONC_EXTRACT_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("extrait", re.compile(r"\b(extrait de parfum|extrait|pure parfum|pure perfume)\b", re.I)),
    ("elixir", re.compile(r"\b(elixir|élixir|absolu|absolue|le parfum)\b", re.I)),
    ("edp_intense", re.compile(r"\b(eau de parfum intense|edp intense|intense|extreme|extrême)\b", re.I)),
    ("edp", re.compile(r"\b(eau de parfum|edp)\b", re.I)),
    ("edt", re.compile(r"\b(eau de toilette|edt)\b", re.I)),
    ("edc", re.compile(r"\b(eau de cologne|cologne|edc)\b", re.I)),
    ("parfum", re.compile(r"\b(parfum)\b", re.I)),
)
_GENERIC_EAU_RE = re.compile(r"\b(eau de parfum|eau de toilette|eau de cologne)\b", re.I)

# Marketing noise stripped from eBay titles prior to product-name similarity matching
_TITLE_NOISE_RE = re.compile(
    r"\b("
    r"brand\s*new|new\s*in\s*box|nib|bnib|new\s*sealed|sealed|factory\s*sealed|"
    r"authentic|100%|original|genuine|fast\s*shipping|free\s*shipping|ship\s*free|"
    r"new|can|box|boxed|tester|retail|unboxed|with\s*box|no\s*box|"
    r"for\s*men|for\s*women|for\s*him|for\s*her|men'?s|women'?s|unisex|men|women|mens|womens|"
    r"fragrance|fragrances|perfume|perfumes|cologne|spray|vaporisateur|natural|"
    r"eau\s*de\s*parfum|eau\s*de\s*toilette|eau\s*de\s*cologne|edp|edt|edc|parfum|extrait|"
    r"fl\.?\s*oz|oz|ml|by|ea"
    r")\b",
    re.I,
)


def _norm_text(value: object) -> str:
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return ""
    decomposed = unicodedata.normalize("NFKD", str(value).strip())
    ascii_like = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return _WS_RE.sub(" ", ascii_like).strip().lower()


def normalize_brand_key(brand: object) -> str:
    """Normalize a fragrance house name into a canonical brand matching key."""
    norm = _norm_text(brand)
    if not norm:
        return ""
    if norm in BRAND_ALIASES:
        return BRAND_ALIASES[norm]
    cleaned = _NON_ALNUM_RE.sub(" ", norm)
    cleaned = _WS_RE.sub(" ", cleaned).strip()
    if cleaned in BRAND_ALIASES:
        return BRAND_ALIASES[cleaned]
    stripped = _WS_RE.sub(" ", _BRAND_SUFFIX_RE.sub("", cleaned)).strip()
    if stripped in BRAND_ALIASES:
        return BRAND_ALIASES[stripped]
    return stripped or cleaned


def extract_volume_ml(title: object) -> float | None:
    """Extract bottle volume in mL from an e-commerce listing title.

    Accepts only full-size bottles in [25 ml, 300 ml]. Rejects decants/minis.
    """
    text = str(title or "")
    if not text.strip():
        return None

    ml_candidates: list[float] = []
    for match in _ML_RE.finditer(text):
        val = float(match.group(1))
        if 25.0 <= val <= 300.0:
            ml_candidates.append(val)
    if ml_candidates:
        return round(max(ml_candidates), 1)

    oz_candidates: list[float] = []
    for match in _OZ_RE.finditer(text):
        val_ml = float(match.group(1)) * 29.5735
        if 25.0 <= val_ml <= 300.0:
            oz_candidates.append(val_ml)
    if oz_candidates:
        # Snap common retail sizes (3.4 oz = 100 ml, 1.7 oz = 50 ml, 2.5 oz = 75 ml, 4.2 oz = 125 ml, 6.7 oz = 200 ml)
        raw_ml = max(oz_candidates)
        for standard in (30.0, 50.0, 60.0, 75.0, 90.0, 100.0, 120.0, 125.0, 150.0, 200.0):
            if abs(raw_ml - standard) <= 3.5:
                return standard
        return round(raw_ml, 1)

    return None


def detect_listing_concentration(title: object, listing_type: object) -> str:
    """Infer concentration class from listing title + type column."""
    for text in (str(title or ""), str(listing_type or "")):
        if not text.strip():
            continue
        for label, pat in _CONC_EXTRACT_PATTERNS:
            if pat.search(text):
                if label == "parfum" and _GENERIC_EAU_RE.search(text):
                    continue
                return label
    return "unknown"


def load_fx_rates(fx_path: Path = FX_RATES_PATH) -> dict[str, float]:
    """Load static currency -> EUR conversion rates."""
    if not fx_path.exists():
        return {"EUR": 1.0, "USD": 0.92, "GBP": 1.17, "CAD": 0.67, "AUD": 0.60, "AED": 0.25}
    payload = json.loads(fx_path.read_text(encoding="utf-8"))
    return {str(k).upper(): float(v) for k, v in (payload.get("rates_to_eur") or {}).items()}


def parse_price_eur(
    price: object,
    price_with_currency: object,
    fx_rates: dict[str, float],
) -> tuple[float | None, str]:
    """Parse listing price and convert to EUR using static FX table."""
    try:
        amount = float(price)
    except (TypeError, ValueError):
        return None, "USD"
    if not np.isfinite(amount) or amount <= 0:
        return None, "USD"

    curr_str = str(price_with_currency or "").upper()
    currency = "USD"
    if "€" in curr_str or "EUR" in curr_str:
        currency = "EUR"
    elif "£" in curr_str or "GBP" in curr_str:
        currency = "GBP"
    elif "C $" in curr_str or "CAD" in curr_str:
        currency = "CAD"
    elif "AU $" in curr_str or "AUD" in curr_str:
        currency = "AUD"
    elif "AED" in curr_str:
        currency = "AED"
    elif "CHF" in curr_str:
        currency = "CHF"
    elif "US $" in curr_str or "USD" in curr_str or "$" in curr_str:
        currency = "USD"

    rate = fx_rates.get(currency, 0.92)
    return round(amount * rate, 2), currency


def _clean_product_title(title: str, brand_raw: str, brand_key: str) -> str:
    """Strip brand, volume, UPC, concentration, and retail boilerplate from a listing title."""
    t = _norm_text(title)
    t = _UPC_RE.sub(" ", t)
    t = _ML_RE.sub(" ", t)
    t = _OZ_RE.sub(" ", t)
    # Remove brand words
    for b_variant in {brand_key, _norm_text(brand_raw)}:
        b_clean = _NON_ALNUM_RE.sub(" ", b_variant).strip()
        if b_clean and len(b_clean) >= 3:
            t = re.sub(rf"\b{re.escape(b_clean)}\b", " ", t)
    t = _TITLE_NOISE_RE.sub(" ", t)
    t = _NON_ALNUM_RE.sub(" ", t)
    return _WS_RE.sub(" ", t).strip()


def _clean_catalog_name(name: str, brand_key: str) -> str:
    """Normalize a catalog perfume name into core tokens for comparison."""
    n = _norm_text(name)
    n = _TITLE_NOISE_RE.sub(" ", n)
    if brand_key and len(brand_key) >= 3:
        n = re.sub(rf"\b{re.escape(brand_key)}\b", " ", n)
    n = _NON_ALNUM_RE.sub(" ", n)
    return _WS_RE.sub(" ", n).strip()


def clean_ecommerce_listings(
    raw_df: pd.DataFrame,
    fx_rates_path: Path = FX_RATES_PATH,
) -> pd.DataFrame:
    """Filter counterfeit/decant/set listings and normalize volume & EUR/100ml prices."""
    if raw_df is None or raw_df.empty:
        return pd.DataFrame()

    fx_rates = load_fx_rates(fx_rates_path)
    records: list[dict[str, Any]] = []

    for row in raw_df.itertuples(index=False):
        brand_raw = str(getattr(row, "brand", "") or "").strip()
        title = str(getattr(row, "title", "") or "").strip()
        listing_type = str(getattr(row, "type", "") or "").strip()
        price_raw = getattr(row, "price", None)
        price_curr = getattr(row, "priceWithCurrency", "")

        # Guard 1: Reject blocked / generic / unbranded sellers
        brand_norm = _norm_text(brand_raw)
        if brand_norm in BLOCKED_BRANDS or len(brand_norm) < 2:
            continue
        if "," in brand_norm or "/" in brand_norm:
            # Multi-brand lot strings like "Dior, Creed"
            continue

        # Guard 2: Reject obfuscated counterfeits and non-full-bottle listings
        if not title or OBFUSCATED_TITLE_RE.search(title) or EXCLUDED_LISTING_RE.search(title):
            continue
        if EXCLUDED_LISTING_RE.search(listing_type):
            continue

        # Guard 3: Require valid full-size volume in [25 ml, 300 ml]
        volume_ml = extract_volume_ml(title)
        if volume_ml is None:
            continue

        # Guard 4: Parse price to EUR & enforce realistic retail bounds
        price_eur, currency = parse_price_eur(price_raw, price_curr, fx_rates)
        if price_eur is None or price_eur < 8.0 or price_eur > 1200.0:
            continue
        price_per_100ml = round(price_eur * (100.0 / volume_ml), 2)
        if price_per_100ml < 10.0 or price_per_100ml > 900.0:
            continue

        brand_key = normalize_brand_key(brand_raw)
        if not brand_key or brand_key in BLOCKED_BRANDS:
            continue

        conc = detect_listing_concentration(title, listing_type)
        core_title = _clean_product_title(title, brand_raw, brand_key)
        if len(core_title) < 2:
            continue

        records.append(
            {
                "brand_raw": brand_raw,
                "brand_key": brand_key,
                "title": title,
                "core_title": core_title,
                "listing_concentration": conc,
                "volume_ml": volume_ml,
                "currency": currency,
                "price_eur": price_eur,
                "price_per_100ml_eur": price_per_100ml,
            }
        )

    cleaned = pd.DataFrame(records)
    logger.info(
        "Cleaned e-commerce listings: %d / %d passed anti-counterfeit & volume guardrails.",
        len(cleaned),
        len(raw_df),
    )
    return cleaned


def _concentration_compat(listing_conc: str, catalog_conc: str) -> float:
    """Return compatibility bonus/penalty between listing and catalog concentration."""
    if listing_conc == "unknown" or catalog_conc == "unknown":
        return 0.0
    if listing_conc == catalog_conc:
        return 0.05
    # Compatible close variants (e.g. edp vs edp_intense)
    if {listing_conc, catalog_conc} == {"edp", "edp_intense"}:
        return -0.02
    # Explicit mismatch (e.g. EDT listing vs EDP catalog entry)
    return -0.15


def match_prices_to_perfumes(
    perfumes_df: pd.DataFrame,
    ecommerce_raw_df: pd.DataFrame,
    fx_rates_path: Path = FX_RATES_PATH,
    min_score: float = 0.88,
) -> pd.DataFrame:
    """Conservatively match cleaned e-commerce listings to catalog perfumes.

    Returns a DataFrame indexed by `perfume_id` with columns:
      - perfume_id
      - estimated_price_eur
      - price_per_100ml_eur
      - price_min_eur
      - price_max_eur
      - price_sample_count
      - price_confidence ('high' | 'medium')
      - inferred_concentration (only set when high-confidence & unambiguous)
    """
    empty_cols = [
        "perfume_id",
        "estimated_price_eur",
        "price_per_100ml_eur",
        "price_min_eur",
        "price_max_eur",
        "price_sample_count",
        "price_confidence",
        "inferred_concentration",
    ]
    listings = clean_ecommerce_listings(ecommerce_raw_df, fx_rates_path=fx_rates_path)
    if listings.empty or perfumes_df.empty:
        return pd.DataFrame(columns=empty_cols)

    # Index catalog perfumes by brand_key for O(1) brand blocking
    brand_buckets: dict[str, list[tuple[str, str, set[str], str, int]]] = {}
    for row in perfumes_df[
        ["perfume_id", "brand", "name", "concentration_type", "popularity_magnitude"]
    ].itertuples(index=False):
        b_key = normalize_brand_key(row.brand)
        if not b_key:
            continue
        core_name = _clean_catalog_name(str(row.name), b_key)
        if len(core_name) < 2:
            continue
        tokens = set(core_name.split())
        pop = int(row.popularity_magnitude) if pd.notna(row.popularity_magnitude) else 0
        brand_buckets.setdefault(b_key, []).append(
            (str(row.perfume_id), core_name, tokens, str(row.concentration_type or "unknown"), pop)
        )

    matched_rows: list[dict[str, Any]] = []
    for lst in listings.itertuples(index=False):
        candidates = brand_buckets.get(lst.brand_key)
        if not candidates:
            continue

        lst_core = lst.core_title
        lst_tokens = set(lst_core.split())
        if not lst_tokens:
            continue

        best_match: tuple[float, int, str, str] | None = None
        for pid, cat_core, cat_tokens, cat_conc, pop in candidates:
            # Fast lexical pre-filter: must share at least one token >= 2 chars
            shared = lst_tokens & cat_tokens
            if not shared:
                continue

            if lst_core == cat_core:
                base_sim = 1.0
            else:
                seq_ratio = SequenceMatcher(None, lst_core, cat_core).ratio()
                # Token Jaccard prevents short generic names ("Noir") from matching long flankers
                jaccard = len(shared) / len(lst_tokens | cat_tokens)
                # Exact token subset only rewarded if listing doesn't add many extra flanker words
                extra_lst = len(lst_tokens - cat_tokens)
                extra_cat = len(cat_tokens - lst_tokens)
                if cat_tokens.issubset(lst_tokens) and extra_lst <= 1 and len(cat_tokens) >= 2:
                    base_sim = max(seq_ratio, 0.91)
                elif extra_cat == 0 and extra_lst == 0:
                    base_sim = 0.98
                else:
                    base_sim = 0.55 * seq_ratio + 0.45 * jaccard

            score = base_sim + _concentration_compat(lst.listing_concentration, cat_conc)
            if score < min_score:
                continue

            # Tie-break by (score, popularity)
            cand_tuple = (round(score, 4), pop, pid, cat_conc)
            if best_match is None or (cand_tuple[0], cand_tuple[1]) > (best_match[0], best_match[1]):
                best_match = cand_tuple

        if best_match is not None:
            matched_rows.append(
                {
                    "perfume_id": best_match[2],
                    "match_score": best_match[0],
                    "price_eur": lst.price_eur,
                    "price_per_100ml_eur": lst.price_per_100ml_eur,
                    "listing_concentration": lst.listing_concentration,
                }
            )

    if not matched_rows:
        logger.info("No conservative e-commerce price matches found.")
        return pd.DataFrame(columns=empty_cols)

    matched_df = pd.DataFrame(matched_rows)

    # Aggregate per perfume_id with IQR outlier rejection
    agg_records: list[dict[str, Any]] = []
    for pid, grp in matched_df.groupby("perfume_id", sort=False):
        p100 = grp["price_per_100ml_eur"].to_numpy(dtype=float)
        pe = grp["price_eur"].to_numpy(dtype=float)
        scores = grp["match_score"].to_numpy(dtype=float)

        if len(p100) >= 4:
            q1, q3 = np.percentile(p100, [25, 75])
            iqr = q3 - q1
            mask = (p100 >= q1 - 1.5 * iqr) & (p100 <= q3 + 1.5 * iqr)
            if mask.any():
                p100 = p100[mask]
                pe = pe[mask]
                scores = scores[mask]

        n_samples = int(len(p100))
        med_100 = float(np.median(p100))
        med_price = float(np.median(pe))
        min_100 = float(np.min(p100))
        max_100 = float(np.max(p100))
        max_score = float(np.max(scores))

        spread_ratio = (max_100 / min_100) if min_100 > 0 else 99.0
        if n_samples >= 2 and spread_ratio <= 2.0 and max_score >= 0.92:
            confidence = "high"
        elif n_samples == 1 and max_score >= 0.96:
            confidence = "medium"
        elif n_samples >= 2 and spread_ratio <= 2.5:
            confidence = "medium"
        else:
            confidence = "medium"

        # Infer concentration only if listings agree unambiguously
        known_concs = [c for c in grp["listing_concentration"] if c != "unknown"]
        inferred_conc: str | None = None
        if confidence == "high" and known_concs and len(set(known_concs)) == 1:
            inferred_conc = known_concs[0]

        agg_records.append(
            {
                "perfume_id": str(pid),
                "estimated_price_eur": round(med_price, 2),
                "price_per_100ml_eur": round(med_100, 2),
                "price_min_eur": round(min_100, 2),
                "price_max_eur": round(max_100, 2),
                "price_sample_count": n_samples,
                "price_confidence": confidence,
                "inferred_concentration": inferred_conc,
            }
        )

    result = pd.DataFrame(agg_records, columns=empty_cols)
    logger.info(
        "Matched e-commerce prices to %d unique perfumes (high=%d, medium=%d) from %d matched listings.",
        len(result),
        int((result["price_confidence"] == "high").sum()),
        int((result["price_confidence"] == "medium").sum()),
        len(matched_df),
    )
    return result


def match_10ml_retail_prices(
    perfumes_df: pd.DataFrame,
    csv_path: Path = RAW_HF_10ML_DIR / "dupe_price_gap_2026.csv",
    min_score: float = 0.88,
) -> pd.DataFrame:
    """Match verified 2026 EUR retail prices from Hugging Face `10ml/perfume-dupe-prices` (CC BY 4.0).

    Extracts both original niche/designer prices and dupe retail prices, converts to EUR/100ml,
    applies the same strict conservative brand-blocking + title similarity threshold (`>= 0.88`),
    and returns high-confidence verified prices without ever fabricating unmatched entries.
    """
    empty_cols = [
        "perfume_id",
        "estimated_price_eur",
        "price_per_100ml_eur",
        "price_min_eur",
        "price_max_eur",
        "price_sample_count",
        "price_confidence",
        "inferred_concentration",
    ]
    if not csv_path.exists() or perfumes_df.empty:
        return pd.DataFrame(columns=empty_cols)

    raw = pd.read_csv(csv_path)
    if raw.empty:
        return pd.DataFrame(columns=empty_cols)

    # Flatten both original & dupe sides into verified retail entries
    entries: list[tuple[str, str, float, float]] = []
    for row in raw.itertuples(index=False):
        for brand_col, name_col, price_col, size_col, ppm_col in (
            ("original_house", "original", "original_price_eur", "original_size_ml", "original_price_per_ml_eur"),
            ("dupe_house", "dupe", "dupe_price_eur", "dupe_size_ml", "dupe_price_per_ml_eur"),
        ):
            brand = str(getattr(row, brand_col, "") or "").strip()
            name = str(getattr(row, name_col, "") or "").strip()
            price_eur = pd.to_numeric(getattr(row, price_col, None), errors="coerce")
            size_ml = pd.to_numeric(getattr(row, size_col, None), errors="coerce")
            ppm = pd.to_numeric(getattr(row, ppm_col, None), errors="coerce")
            if not brand or not name or pd.isna(price_eur) or float(price_eur) < 8.0:
                continue
            if pd.notna(ppm) and float(ppm) > 0:
                price_100ml = float(ppm) * 100.0
            elif pd.notna(size_ml) and float(size_ml) >= 25.0:
                price_100ml = (float(price_eur) / float(size_ml)) * 100.0
            else:
                continue
            if not (10.0 <= price_100ml <= 900.0):
                continue
            b_key = normalize_brand_key(brand)
            if not b_key or b_key in BLOCKED_BRANDS:
                continue
            core_title = _clean_catalog_name(name, b_key)
            if len(core_title) < 2:
                continue
            entries.append((b_key, core_title, float(price_eur), float(price_100ml)))

    if not entries:
        return pd.DataFrame(columns=empty_cols)

    brand_buckets: dict[str, list[tuple[str, str, set[str], int]]] = {}
    for row in perfumes_df[["perfume_id", "brand", "name", "popularity_magnitude"]].itertuples(index=False):
        b_key = normalize_brand_key(row.brand)
        if not b_key:
            continue
        core_name = _clean_catalog_name(str(row.name), b_key)
        if len(core_name) < 2:
            continue
        pop = int(row.popularity_magnitude) if pd.notna(row.popularity_magnitude) else 0
        brand_buckets.setdefault(b_key, []).append((str(row.perfume_id), core_name, set(core_name.split()), pop))

    matched_rows: list[dict[str, Any]] = []
    for b_key, lst_core, price_eur, price_100ml in entries:
        candidates = brand_buckets.get(b_key)
        if not candidates:
            continue
        lst_tokens = set(lst_core.split())
        if not lst_tokens:
            continue
        best: tuple[float, int, str] | None = None
        for pid, cat_core, cat_tokens, pop in candidates:
            shared = lst_tokens & cat_tokens
            if not shared:
                continue
            if lst_core == cat_core:
                score = 1.0
            else:
                seq_ratio = SequenceMatcher(None, lst_core, cat_core).ratio()
                jaccard = len(shared) / len(lst_tokens | cat_tokens)
                extra_lst = len(lst_tokens - cat_tokens)
                extra_cat = len(cat_tokens - lst_tokens)
                if cat_tokens.issubset(lst_tokens) and extra_lst <= 1 and len(cat_tokens) >= 2:
                    score = max(seq_ratio, 0.91)
                elif extra_cat == 0 and extra_lst == 0:
                    score = 0.98
                else:
                    score = 0.55 * seq_ratio + 0.45 * jaccard
            if score < min_score:
                continue
            cand_tuple = (round(score, 4), pop, pid)
            if best is None or (cand_tuple[0], cand_tuple[1]) > (best[0], best[1]):
                best = cand_tuple
        if best is not None:
            matched_rows.append(
                {
                    "perfume_id": best[2],
                    "price_eur": price_eur,
                    "price_per_100ml_eur": price_100ml,
                }
            )

    if not matched_rows:
        return pd.DataFrame(columns=empty_cols)

    matched_df = pd.DataFrame(matched_rows)
    agg_records: list[dict[str, Any]] = []
    for pid, grp in matched_df.groupby("perfume_id", sort=False):
        p100 = grp["price_per_100ml_eur"].to_numpy(dtype=float)
        pe = grp["price_eur"].to_numpy(dtype=float)
        agg_records.append(
            {
                "perfume_id": str(pid),
                "estimated_price_eur": round(float(np.median(pe)), 2),
                "price_per_100ml_eur": round(float(np.median(p100)), 2),
                "price_min_eur": round(float(np.min(p100)), 2),
                "price_max_eur": round(float(np.max(p100)), 2),
                "price_sample_count": int(len(p100)),
                "price_confidence": "high",
                "inferred_concentration": None,
            }
        )

    result = pd.DataFrame(agg_records, columns=empty_cols)
    logger.info(
        "Matched 10ml/perfume-dupe-prices (2026 EUR, CC BY 4.0) to %d unique high-confidence perfumes.",
        len(result),
    )
    return result
