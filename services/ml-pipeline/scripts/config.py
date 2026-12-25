"""Centralized configuration, paths, and domain taxonomies for Mir'at Oud."""

from __future__ import annotations

import os
from pathlib import Path

PIPELINE_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PIPELINE_ROOT / "data"

RAW_DATA_DIR = Path(os.getenv("RAW_DATA_DIR", str(DATA_DIR / "raw")))
RAW_OLGA_DIR = Path(os.getenv("RAW_OLGA_DIR", str(RAW_DATA_DIR / "fragrantica_olga")))
RAW_ECOMMERCE_DIR = Path(os.getenv("RAW_ECOMMERCE_DIR", str(RAW_DATA_DIR / "ecommerce_prices")))
RAW_FX_LIVE_DIR = Path(os.getenv("RAW_FX_LIVE_DIR", str(RAW_DATA_DIR / "fx_rates_live")))
RAW_PUBCHEM_DIR = Path(os.getenv("RAW_PUBCHEM_DIR", str(RAW_DATA_DIR / "pubchem_molecules")))
RAW_PYRFUME_DIR = Path(os.getenv("RAW_PYRFUME_DIR", str(RAW_DATA_DIR / "pyrfume_goodscents")))
RAW_HF_10ML_DIR = Path(os.getenv("RAW_HF_10ML_DIR", str(RAW_DATA_DIR / "hf_10ml_prices")))
RAW_HF_SCENTO_DIR = Path(os.getenv("RAW_HF_SCENTO_DIR", str(RAW_DATA_DIR / "hf_scento")))
REFERENCE_DATA_DIR = Path(os.getenv("REFERENCE_DATA_DIR", str(DATA_DIR / "reference")))
BRONZE_DATA_DIR = Path(os.getenv("BRONZE_DATA_DIR", str(DATA_DIR / "bronze")))
SILVER_DATA_DIR = Path(os.getenv("SILVER_DATA_DIR", str(DATA_DIR / "silver")))
GOLD_DATA_DIR = Path(os.getenv("GOLD_DATA_DIR", str(DATA_DIR / "gold")))
DUCKDB_PATH = Path(os.getenv("DUCKDB_PATH", str(GOLD_DATA_DIR / "mirat_oud.duckdb")))
MODELS_DIR = Path(os.getenv("MODELS_DIR", str(PIPELINE_ROOT / "models")))
CUSTOM_RELEASES_PATH = DATA_DIR / "custom_releases.json"
NOTES_TAXONOMY_PATH = REFERENCE_DATA_DIR / "notes_taxonomy.json"
CURATED_DUPES_PATH = REFERENCE_DATA_DIR / "oriental_dupes_ground_truth.csv"
FX_RATES_PATH = REFERENCE_DATA_DIR / "fx_rates.json"
PUBCHEM_MOLECULES_REF_PATH = REFERENCE_DATA_DIR / "pubchem_note_molecules.json"

KAGGLE_DATASET_SLUG = "ledecanteur/fragrantica-perfumes"
KAGGLE_OLGA_SLUG = "olgagmiufana1/fragrantica-com-fragrance-dataset"
KAGGLE_ECOMMERCE_SLUG = "kanchana1990/perfume-e-commerce-dataset-2024"

# Brick 4 (2026 Multi-Source Diversification — REST APIs + Hugging Face CC BY 4.0)
FRANKFURTER_API_URL = os.getenv(
    "FRANKFURTER_API_URL",
    "https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD,GBP,AED,SAR",
)
PUBCHEM_PUG_REST_BASE = os.getenv(
    "PUBCHEM_PUG_REST_BASE",
    "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid",
)
PYRFUME_GOODSCENTS_STIMULI_URL = os.getenv(
    "PYRFUME_GOODSCENTS_STIMULI_URL",
    "https://raw.githubusercontent.com/pyrfume/pyrfume-data/main/goodscents/stimuli.csv",
)
PYRFUME_GOODSCENTS_BEHAVIOR_URL = os.getenv(
    "PYRFUME_GOODSCENTS_BEHAVIOR_URL",
    "https://raw.githubusercontent.com/pyrfume/pyrfume-data/main/goodscents/behavior.csv",
)
HF_10ML_DUPES_URL = os.getenv(
    "HF_10ML_DUPES_URL",
    "https://huggingface.co/datasets/10ml/perfume-dupe-prices/resolve/main/dupe-price-gap-2026-10.csv",
)
HF_SCENTO_HOUSES_URL = os.getenv(
    "HF_SCENTO_HOUSES_URL",
    "https://huggingface.co/datasets/scento/perfume-database/resolve/main/houses.csv",
)
HF_SCENTO_MATERIALS_URL = os.getenv(
    "HF_SCENTO_MATERIALS_URL",
    "https://huggingface.co/datasets/scento/perfume-database/resolve/main/materials.csv",
)
RANDOM_SEED = 42

# Standardized olfactory families matching supabase/migrations/001_init_schema.sql
OLFACTORY_FAMILIES: tuple[str, ...] = (
    "amber_oriental",
    "woody_spicy",
    "floral_powdery",
    "fresh_citrus",
    "gourmand",
)

# Minimum community vote thresholds for reliable ML supervision targets
MIN_LONGEVITY_VOTES = 10
MIN_SILLAGE_VOTES = 10
MIN_SEASON_VOTES = 10
MIN_DAYPART_VOTES = 10
MIN_RATING_VOTES = 5

# Pyramid weighting specified in docs/PROJECT_BRIEF.md
PYRAMID_WEIGHTS: dict[str, float] = {
    "base": 0.50,
    "middle": 0.35,
    "top": 0.15,
    "flat": 0.33,
}

# Curated lowercase set of Middle Eastern / Oriental & Oriental-dupe fragrance houses
# Audited directly against ledecanteur/fragrantica-perfumes brand vocabulary.
ORIENTAL_HOUSES: frozenset[str] = frozenset(
    {
        "lattafa perfumes",
        "lattafa",
        "lattafa pride",
        "maison alhambra",
        "armaf",
        "afnan",
        "al haramain perfumes",
        "al haramain",
        "rasasi",
        "auraa desire by rasasi",
        "swiss arabian",
        "ajmal",
        "arabian oud",
        "abdul samad al qurashi",
        "ibraheem alqurashi",
        "ibrahim al qurashi",
        "ahmed al maghribi",
        "paris corner",
        "french avenue",
        "fragrance world",
        "pendora scents",
        "emir",
        "north stag",
        "khadlaj perfumes",
        "khadlaj",
        "zimaya",
        "rue broca",
        "dumont",
        "dumont paris",
        "alrehab perfumes",
        "al rehab",
        "al-rehab",
        "nabeel",
        "ard al zaafaran",
        "asdaaf",
        "al wataniah",
        "riiffs perfumes",
        "riiffs",
        "gissah",
        "reef perfumes",
        "reef",
        "assaf",
        "laverne",
        "amouage",
        "nishane",
        "kayali fragrances",
        "kayali",
        "attar collection",
        "hind al oud",
        "anfas",
        "the spirit of dubai",
        "spirit of dubai",
        "omanluxury",
        "taif al emarat",
        "al jazeera perfumes",
        "ghawali",
        "hamidi",
        "hamidi oud & perfumes",
        "sterling parfums",
        "flavia",
        "just jack",
        "emper",
        "milestone perfumes",
        "grandeur",
        "nusuk",
        "anfar",
        "anfar london",
        "adyan by anfar",
        "orientica",
        "orientica premium",
        "rooh al oud",
        "oud elite",
        "al majed for oud",
        "mamlakat al oud",
        "bharara",
        "khalis",
        "my perfumes",
        "my perfumes select",
        "arabiyat",
        "arabiyat prestige",
        "el nabil",
        "osmanli oud",
        "ensar oud",
        "sultan pasha attars",
        "elixir attar",
        "atyab al marshoud",
        "azheroud",
        "blend oud",
        "ministry of oud",
        "ministry of gourmand",
        "fa paris",
    }
)

# Mapping from Fragrantica accord names (lowercase) to the 5 standardized Supabase olfactory families.
ACCORD_TO_FAMILY: dict[str, str] = {
    # Amber / Oriental / Oud / Resin / Vanilla-Amber
    "amber": "amber_oriental",
    "oud": "amber_oriental",
    "balsamic": "amber_oriental",
    "animalic": "amber_oriental",
    "musky": "amber_oriental",
    "smoky": "amber_oriental",
    "leather": "amber_oriental",
    "tobacco": "amber_oriental",
    "beeswax": "amber_oriental",
    "rum": "amber_oriental",
    "whiskey": "amber_oriental",
    # Woody / Spicy / Earthy
    "woody": "woody_spicy",
    "warm spicy": "woody_spicy",
    "fresh spicy": "woody_spicy",
    "soft spicy": "woody_spicy",
    "spice": "woody_spicy",
    "patchouli": "woody_spicy",
    "earthy": "woody_spicy",
    "mossy": "woody_spicy",
    "conifer": "woody_spicy",
    "foresty": "woody_spicy",
    "cinnamon": "woody_spicy",
    "camphor": "woody_spicy",
    "anis": "woody_spicy",
    "terpenic": "woody_spicy",
    "cannabis": "woody_spicy",
    "mineral": "woody_spicy",
    # Floral / Rose / Iris / Powdery
    "floral": "floral_powdery",
    "white floral": "floral_powdery",
    "yellow floral": "floral_powdery",
    "rose": "floral_powdery",
    "powdery": "floral_powdery",
    "iris": "floral_powdery",
    "violet": "floral_powdery",
    "tuberose": "floral_powdery",
    "lavender": "floral_powdery",
    "aldehydic": "floral_powdery",
    "soapy": "floral_powdery",
    # Fresh / Citrus / Aquatic / Green / Fruity
    "citrus": "fresh_citrus",
    "fresh": "fresh_citrus",
    "aromatic": "fresh_citrus",
    "green": "fresh_citrus",
    "herbal": "fresh_citrus",
    "aquatic": "fresh_citrus",
    "ozonic": "fresh_citrus",
    "marine": "fresh_citrus",
    "salty": "fresh_citrus",
    "fruity": "fresh_citrus",
    "tropical": "fresh_citrus",
    "pear": "fresh_citrus",
    "sour": "fresh_citrus",
    "champagne": "fresh_citrus",
    "metallic": "fresh_citrus",
    # Gourmand / Vanilla / Tonka / Coffee / Cacao / Sweet
    "gourmand": "gourmand",
    "sweet": "gourmand",
    "vanilla": "gourmand",
    "caramel": "gourmand",
    "lactonic": "gourmand",
    "milky": "gourmand",
    "honey": "gourmand",
    "almond": "gourmand",
    "nutty": "gourmand",
    "coconut": "gourmand",
    "cacao": "gourmand",
    "chocolate": "gourmand",
    "coffee": "gourmand",
    "cherry": "gourmand",
    "coca-cola": "gourmand",
    "wine": "gourmand",
}
