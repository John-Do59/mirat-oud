"""Step 2 (Silver Layer): Clean, normalize, enrich (3 Bricks), and merge custom releases.

Reads:
  - data/bronze/perfumes.parquet
  - data/bronze/similar_edges.parquet (optional)
  - data/bronze/perfumes_olga.parquet (optional Brick 1)
  - data/bronze/ecommerce_listings.parquet (optional Brick 2)
  - data/reference/notes_taxonomy.json (Brick 3)
  - data/reference/oriental_dupes_ground_truth.csv (Brick 3)
  - data/custom_releases.json

Writes:
  - data/silver/perfumes_cleaned.parquet
  - data/silver/similar_edges_cleaned.parquet
  - data/silver/curated_dupes_resolved.parquet
  - data/silver/silver_metadata.json
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

import numpy as np
import pandas as pd
from pydantic import BaseModel, Field

from config import (
    ACCORD_TO_FAMILY,
    BRONZE_DATA_DIR,
    CURATED_DUPES_PATH,
    CUSTOM_RELEASES_PATH,
    FX_RATES_PATH,
    MIN_DAYPART_VOTES,
    MIN_LONGEVITY_VOTES,
    MIN_RATING_VOTES,
    MIN_SEASON_VOTES,
    MIN_SILLAGE_VOTES,
    NOTES_TAXONOMY_PATH,
    OLFACTORY_FAMILIES,
    ORIENTAL_HOUSES,
    RAW_HF_10ML_DIR,
    SILVER_DATA_DIR,
)
from price_matcher import match_10ml_retail_prices, match_prices_to_perfumes
from taxonomy import NoteTaxonomy, load_taxonomy

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.build_silver")

_WHITESPACE_RE = re.compile(r"\s+")
_SLUG_RE = re.compile(r"[^a-z0-9]+")

CONCENTRATION_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("oil_attar", re.compile(r"\b(perfume oil|attar|concentrated perfume oil|cpo|mukhallat|huile de parfum)\b", re.I)),
    ("extrait", re.compile(r"\b(extrait de parfum|extrait|pure perfume|pure parfum)\b", re.I)),
    ("elixir", re.compile(r"\b(elixir|élixir|absolu|absolue|le parfum)\b", re.I)),
    ("edp_intense", re.compile(r"\b(eau de parfum intense|edp intense|intense|extreme|extrême)\b", re.I)),
    ("edp", re.compile(r"\b(eau de parfum|edp)\b", re.I)),
    ("parfum", re.compile(r"\b(parfum|esprit de parfum)\b", re.I)),
    ("mist", re.compile(r"\b(body mist|hair mist|fragrance mist|body spray|brume|splash)\b", re.I)),
    ("edc", re.compile(r"\b(eau de cologne|cologne|edc|eau fraiche|eau fraîche)\b", re.I)),
    ("edt", re.compile(r"\b(eau de toilette|edt)\b", re.I)),
)
_GENERIC_EAU_RE = re.compile(r"\b(eau de parfum|eau de toilette|eau de cologne)\b", re.I)


def extract_concentration_type(name: object, description: object) -> str:
    """Extract fragrance concentration class from perfume name and full description.

    Prioritizes explicit matches in the title, then falls back to the full description.
    Avoids false-positive 'parfum' matches when 'Eau de Parfum/Toilette/Cologne' appears.
    """
    for text in (str(name or ""), str(description or "")):
        if not text.strip():
            continue
        for label, pattern in CONCENTRATION_PATTERNS:
            if pattern.search(text):
                if label == "parfum" and _GENERIC_EAU_RE.search(text):
                    continue
                return label
    return "unknown"


class CustomRelease(BaseModel):
    """Schema for manually curated recent oriental releases in custom_releases.json."""

    perfume_id: str = Field(..., min_length=2)
    name: str = Field(..., min_length=1)
    brand: str = Field(..., min_length=1)
    year: int | None = Field(default=None, ge=1900, le=2035)
    collection: str | None = None
    gender: Literal["unisex", "male", "female"] = "unisex"
    description: str | None = None
    accords: dict[str, float] = Field(default_factory=dict)
    notes_top: dict[str, float] = Field(default_factory=dict)
    notes_middle: dict[str, float] = Field(default_factory=dict)
    notes_base: dict[str, float] = Field(default_factory=dict)
    notes_flat: dict[str, float] = Field(default_factory=dict)
    is_oriental_house: bool = True
    olfactory_family: Literal[
        "amber_oriental",
        "woody_spicy",
        "floral_powdery",
        "fresh_citrus",
        "gourmand",
    ] | None = None


def normalize_text(value: object) -> str:
    """Lowercase, strip accents (NFKD), and collapse whitespace for matching/search."""
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return ""
    text = str(value).strip()
    if not text:
        return ""
    decomposed = unicodedata.normalize("NFKD", text)
    ascii_like = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return _WHITESPACE_RE.sub(" ", ascii_like).strip().lower()


def slugify(value: str) -> str:
    """Create a URL- and asset-friendly slug (e.g., 'Pink Pepper' -> 'pink-pepper')."""
    return _SLUG_RE.sub("-", normalize_text(value)).strip("-")


def parse_weighted_pipe_field(raw: object) -> dict[str, float]:
    """Parse 'Name:Weight|Name2:Weight2' into {canonical_name: weight}."""
    if raw is None or (isinstance(raw, float) and np.isnan(raw)):
        return {}
    text = str(raw).strip()
    if not text:
        return {}
    result: dict[str, float] = {}
    for entry in text.split("|"):
        entry = entry.strip()
        if not entry:
            continue
        if ":" in entry:
            name_part, weight_part = entry.rsplit(":", 1)
            name = _WHITESPACE_RE.sub(" ", name_part).strip()
            try:
                weight = float(weight_part.strip())
            except ValueError:
                weight = 0.0
        else:
            name = _WHITESPACE_RE.sub(" ", entry).strip()
            weight = 0.0
        if not name:
            continue
        # Keep max weight if the same note appears twice in the same tier
        if name not in result or weight > result[name]:
            result[name] = max(0.0, min(100.0, weight))
    return result


def classify_olfactory_family(accords: dict[str, float]) -> str:
    """Assign one of the 5 Supabase olfactory families from weighted accord strengths."""
    if not accords:
        return "woody_spicy"

    family_scores: dict[str, float] = {fam: 0.0 for fam in OLFACTORY_FAMILIES}
    for accord_name, strength in accords.items():
        fam = ACCORD_TO_FAMILY.get(accord_name.strip().lower())
        if fam is not None:
            weight = float(strength) if strength > 0 else 50.0
            family_scores[fam] += weight

    best_family, best_score = max(family_scores.items(), key=lambda item: item[1])
    if best_score <= 0.0:
        return "woody_spicy"
    return best_family


def compute_weighted_histogram_average(
    df: pd.DataFrame,
    bucket_cols: list[str],
) -> tuple[pd.Series, pd.Series]:
    """Recompute exact weighted mean and total votes from histogram bucket columns.

    Returns (weighted_score, total_votes), with NaN score when total_votes == 0.
    """
    counts = df[bucket_cols].fillna(0).clip(lower=0).astype("float64")
    total_votes = counts.sum(axis=1)
    weights = np.arange(1, len(bucket_cols) + 1, dtype="float64")
    weighted_sum = counts.to_numpy() @ weights
    total_arr = total_votes.to_numpy()
    score = np.full(len(df), np.nan, dtype="float64")
    np.divide(weighted_sum, total_arr, out=score, where=total_arr > 0)
    return (
        pd.Series(score, index=df.index, dtype="float64").round(4),
        total_votes.astype("int64"),
    )


def load_custom_releases(custom_path: Path = CUSTOM_RELEASES_PATH) -> list[CustomRelease]:
    """Load and validate custom oriental releases from JSON."""
    if not custom_path.exists():
        logger.info("No custom releases file at %s; skipping.", custom_path)
        return []
    payload = json.loads(custom_path.read_text(encoding="utf-8"))
    raw_releases = payload.get("releases") or []
    validated = [CustomRelease.model_validate(item) for item in raw_releases]
    logger.info("Validated %d custom releases from %s.", len(validated), custom_path)
    return validated


def _enrich_with_olga(
    df: pd.DataFrame,
    accords_dicts: list[dict[str, float]],
    top_dicts: list[dict[str, float]],
    mid_dicts: list[dict[str, float]],
    base_dicts: list[dict[str, float]],
    flat_dicts: list[dict[str, float]],
    bronze_dir: Path,
) -> tuple[
    pd.DataFrame,
    list[dict[str, float]],
    list[dict[str, float]],
    list[dict[str, float]],
    list[dict[str, float]],
    list[dict[str, float]],
    dict[str, int],
]:
    """Brick 1: Gap-fill missing accords/pyramids/metadata and union unique Olga perfumes."""
    olga_path = bronze_dir / "perfumes_olga.parquet"
    stats = {
        "olga_rows_loaded": 0,
        "matched_by_id": 0,
        "accords_filled": 0,
        "pyramids_upgraded_to_tiered": 0,
        "years_filled": 0,
        "perfumers_filled": 0,
        "descriptions_filled": 0,
        "net_new_perfumes_added": 0,
        "net_new_oriental_added": 0,
    }
    if not olga_path.exists():
        logger.info("No Bronze perfumes_olga.parquet found; skipping Brick 1 enrichment.")
        return df, accords_dicts, top_dicts, mid_dicts, base_dicts, flat_dicts, stats

    olga_df = pd.read_parquet(olga_path)
    stats["olga_rows_loaded"] = int(len(olga_df))
    logger.info("Brick 1: Applying Olga enrichment from %d unique Olga IDs ...", len(olga_df))

    # Build fast lookup maps by exact Fragrantica numeric ID
    olga_by_id: dict[str, dict[str, Any]] = {}
    for row in olga_df.itertuples(index=False):
        pid_str = str(int(row.olga_id))
        olga_by_id[pid_str] = {
            "olga_id": int(row.olga_id),
            "name": str(row.name or "").strip(),
            "brand": str(row.brand or "").strip(),
            "gender": str(row.gender or "unisex").strip().lower(),
            "year": int(row.year) if pd.notna(row.year) else None,
            "rating_value": float(row.rating_value) if pd.notna(row.rating_value) else np.nan,
            "rating_count": int(row.rating_count) if pd.notna(row.rating_count) else 0,
            "perfumers": str(row.perfumers or "").strip(),
            "description": str(row.description or "").strip(),
            "accords": parse_weighted_pipe_field(row.accords),
            "top": parse_weighted_pipe_field(row.notes_top),
            "middle": parse_weighted_pipe_field(row.notes_middle),
            "base": parse_weighted_pipe_field(row.notes_base),
        }

    existing_ids: set[str] = set(df["perfume_id"].astype(str))
    existing_brand_name: set[tuple[str, str]] = set(
        zip(df["brand_normalized"].astype(str), df["name_normalized"].astype(str))
    )

    lineages = list(df["source_lineage"])
    years = list(df["year"])
    perfumers_list = list(df["perfumers"])
    descriptions_list = list(df["description"])
    conc_list = list(df["concentration_type"])

    for idx, pid in enumerate(df["perfume_id"].astype(str)):
        olga_rec = olga_by_id.get(pid)
        if olga_rec is None:
            continue
        stats["matched_by_id"] += 1
        enriched_any = False

        # 1. Fill missing accords
        if not accords_dicts[idx] and olga_rec["accords"]:
            accords_dicts[idx] = olga_rec["accords"]
            stats["accords_filled"] += 1
            enriched_any = True

        # 2. Upgrade flat-only or empty pyramids to tiered Top/Middle/Base
        has_tiered = bool(top_dicts[idx] or mid_dicts[idx] or base_dicts[idx])
        olga_has_tiered = bool(olga_rec["top"] or olga_rec["middle"] or olga_rec["base"])
        if not has_tiered and olga_has_tiered:
            top_dicts[idx] = olga_rec["top"]
            mid_dicts[idx] = olga_rec["middle"]
            base_dicts[idx] = olga_rec["base"]
            stats["pyramids_upgraded_to_tiered"] += 1
            enriched_any = True

        # 3. Fill missing year (if plausible)
        if pd.isna(years[idx]) and olga_rec["year"] is not None and 1700 <= olga_rec["year"] <= 2030:
            years[idx] = olga_rec["year"]
            stats["years_filled"] += 1
            enriched_any = True

        # 4. Fill missing perfumers
        if not str(perfumers_list[idx] or "").strip() and olga_rec["perfumers"]:
            perfumers_list[idx] = olga_rec["perfumers"]
            stats["perfumers_filled"] += 1
            enriched_any = True

        # 5. Fill missing description & recover concentration if unknown
        if not str(descriptions_list[idx] or "").strip() and olga_rec["description"]:
            descriptions_list[idx] = olga_rec["description"]
            stats["descriptions_filled"] += 1
            enriched_any = True
            if conc_list[idx] == "unknown":
                conc_list[idx] = extract_concentration_type(df["name"].iat[idx], olga_rec["description"])

        if enriched_any:
            lineages[idx] = "ledecanteur+olga"

    df["source_lineage"] = pd.Series(lineages, index=df.index, dtype="string")
    df["year"] = pd.Series(years, index=df.index, dtype="Int64")
    df["perfumers"] = pd.Series(perfumers_list, index=df.index, dtype="string")
    df["description"] = pd.Series(descriptions_list, index=df.index, dtype="string")
    df["concentration_type"] = pd.Series(conc_list, index=df.index, dtype="string")

    # Append genuinely new perfumes present only in Olga (not in ledecanteur by ID or brand+name)
    new_rows: list[dict[str, Any]] = []
    for pid_str, rec in olga_by_id.items():
        if pid_str in existing_ids:
            continue
        if not rec["name"] or not rec["brand"]:
            continue
        has_olfactory = bool(rec["accords"] or rec["top"] or rec["middle"] or rec["base"])
        if not has_olfactory:
            continue
        b_norm = normalize_text(rec["brand"])
        n_norm = normalize_text(rec["name"])
        if (b_norm, n_norm) in existing_brand_name:
            continue

        existing_ids.add(pid_str)
        existing_brand_name.add((b_norm, n_norm))

        is_oriental = b_norm in ORIENTAL_HOUSES
        year_v = rec["year"] if (rec["year"] is not None and 1700 <= rec["year"] <= 2030) else pd.NA
        gender_v = rec["gender"] if rec["gender"] in {"male", "female", "unisex"} else "unisex"

        new_rows.append(
            {
                "perfume_id": pid_str,
                "kaggle_id": rec["olga_id"],
                "slug": f"{slugify(rec['brand'])}/{slugify(rec['name'])}",
                "name": rec["name"],
                "brand": rec["brand"],
                "collection": pd.NA,
                "year": year_v,
                "gender": gender_v,
                "perfumers": rec["perfumers"],
                "description": rec["description"],
                "concentration_type": extract_concentration_type(rec["name"], rec["description"]),
                "source": "fragrantica_olga",
                "source_lineage": "olga_only",
                "brand_normalized": b_norm,
                "name_normalized": n_norm,
                "search_text": f"{b_norm} {n_norm}".strip(),
                "is_oriental_house": is_oriental,
                "rating_score": round(rec["rating_value"], 4) if pd.notna(rec["rating_value"]) and 1.0 <= rec["rating_value"] <= 5.0 else np.nan,
                "rating_votes": max(0, int(rec["rating_count"])),
                "longevity_score": np.nan,
                "longevity_votes": 0,
                "sillage_score": np.nan,
                "sillage_votes": 0,
                "price_value_score": np.nan,
                "price_value_votes": 0,
                "season_votes": 0,
                "season_winter_pct": np.nan,
                "season_spring_pct": np.nan,
                "season_summer_pct": np.nan,
                "season_autumn_pct": np.nan,
                "dominant_season": pd.NA,
                "daypart_votes": 0,
                "day_pct": np.nan,
                "night_pct": np.nan,
                "dominant_daypart": pd.NA,
                "have_count": 0,
                "had_count": 0,
                "want_count": 0,
                "people_count": 0,
                "popularity_magnitude": max(0, int(rec["rating_count"])),
            }
        )
        accords_dicts.append(rec["accords"])
        top_dicts.append(rec["top"])
        mid_dicts.append(rec["middle"])
        base_dicts.append(rec["base"])
        flat_dicts.append({})
        stats["net_new_perfumes_added"] += 1
        if is_oriental:
            stats["net_new_oriental_added"] += 1

    if new_rows:
        new_df = pd.DataFrame(new_rows)
        df = pd.concat([df, new_df], ignore_index=True)

    logger.info(
        "Brick 1 summary: matched_id=%d | accords_filled=%d | pyramids_upgraded=%d | "
        "years_filled=%d | perfumers_filled=%d | net_new=%d (oriental=%d)",
        stats["matched_by_id"],
        stats["accords_filled"],
        stats["pyramids_upgraded_to_tiered"],
        stats["years_filled"],
        stats["perfumers_filled"],
        stats["net_new_perfumes_added"],
        stats["net_new_oriental_added"],
    )
    return df, accords_dicts, top_dicts, mid_dicts, base_dicts, flat_dicts, stats


def _attach_olfactory_and_canonical_columns(
    df: pd.DataFrame,
    accords_dicts: list[dict[str, float]],
    top_dicts: list[dict[str, float]],
    mid_dicts: list[dict[str, float]],
    base_dicts: list[dict[str, float]],
    flat_dicts: list[dict[str, float]],
    taxonomy: NoteTaxonomy,
) -> dict[str, Any]:
    """Serialize raw + canonical note pyramids and compute olfactory summary metrics."""
    df["accords_json"] = [json.dumps(d, ensure_ascii=False) for d in accords_dicts]
    df["top_notes_json"] = [json.dumps(d, ensure_ascii=False) for d in top_dicts]
    df["middle_notes_json"] = [json.dumps(d, ensure_ascii=False) for d in mid_dicts]
    df["base_notes_json"] = [json.dumps(d, ensure_ascii=False) for d in base_dicts]
    df["flat_notes_json"] = [json.dumps(d, ensure_ascii=False) for d in flat_dicts]

    df["accord_names"] = [list(d.keys()) for d in accords_dicts]
    df["top_note_names"] = [list(d.keys()) for d in top_dicts]
    df["middle_note_names"] = [list(d.keys()) for d in mid_dicts]
    df["base_note_names"] = [list(d.keys()) for d in base_dicts]
    df["flat_note_names"] = [list(d.keys()) for d in flat_dicts]

    # Brick 3: Canonicalize every tier with Notes Taxonomy
    canon_top_jsons: list[str] = []
    canon_mid_jsons: list[str] = []
    canon_base_jsons: list[str] = []
    canon_flat_jsons: list[str] = []
    canon_all_ids: list[list[str]] = []

    all_note_names: list[list[str]] = []
    notes_voted_flags: list[bool] = []
    has_tiered_flags: list[bool] = []
    note_counts: list[int] = []
    total_note_mentions = 0
    mapped_note_mentions = 0

    for t_d, m_d, b_d, f_d in zip(top_dicts, mid_dicts, base_dicts, flat_dicts):
        tiered = bool(t_d or m_d or b_d)
        has_tiered_flags.append(tiered)
        seen: dict[str, float] = {}
        for d in (t_d, m_d, b_d, f_d):
            for k, w in d.items():
                if k not in seen or w > seen[k]:
                    seen[k] = w
        all_note_names.append(list(seen.keys()))
        note_counts.append(len(seen))
        notes_voted_flags.append(any(w > 0.0 for w in seen.values()))

        ct = taxonomy.canonicalize_dict(t_d)
        cm = taxonomy.canonicalize_dict(m_d)
        cb = taxonomy.canonicalize_dict(b_d)
        cf = taxonomy.canonicalize_dict(f_d)
        canon_top_jsons.append(json.dumps(ct, ensure_ascii=False))
        canon_mid_jsons.append(json.dumps(cm, ensure_ascii=False))
        canon_base_jsons.append(json.dumps(cb, ensure_ascii=False))
        canon_flat_jsons.append(json.dumps(cf, ensure_ascii=False))

        c_seen: dict[str, None] = {}
        for raw_note in seen:
            res = taxonomy.resolve(raw_note)
            total_note_mentions += 1
            if res.is_mapped:
                mapped_note_mentions += 1
            c_seen[res.canonical_id] = None
        canon_all_ids.append(list(c_seen.keys()))

    df["all_note_names"] = all_note_names
    df["canonical_top_notes_json"] = canon_top_jsons
    df["canonical_middle_notes_json"] = canon_mid_jsons
    df["canonical_base_notes_json"] = canon_base_jsons
    df["canonical_flat_notes_json"] = canon_flat_jsons
    df["canonical_note_ids"] = canon_all_ids
    df["note_count"] = pd.Series(note_counts, index=df.index, dtype="int32")
    df["accord_count"] = pd.Series([len(d) for d in accords_dicts], index=df.index, dtype="int32")
    df["has_tiered_notes"] = has_tiered_flags
    df["notes_voted"] = notes_voted_flags
    df["olfactory_family"] = [classify_olfactory_family(d) for d in accords_dicts]

    coverage_pct = round(100.0 * mapped_note_mentions / max(1, total_note_mentions), 2)
    logger.info(
        "Brick 3 taxonomy canonicalization: %d / %d note mentions mapped to %d canonical concepts (%.2f%%).",
        mapped_note_mentions,
        total_note_mentions,
        len(taxonomy.by_id),
        coverage_pct,
    )
    return {
        "total_note_mentions": total_note_mentions,
        "mapped_note_mentions": mapped_note_mentions,
        "canonical_mention_coverage_pct": coverage_pct,
    }


def build_silver_perfumes(
    bronze_dir: Path = BRONZE_DATA_DIR,
    silver_dir: Path = SILVER_DATA_DIR,
    custom_releases_path: Path = CUSTOM_RELEASES_PATH,
    taxonomy_path: Path = NOTES_TAXONOMY_PATH,
    fx_rates_path: Path = FX_RATES_PATH,
) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Clean, normalize, enrich Bronze perfumes (Bricks 1-3), and merge custom releases."""
    bronze_path = bronze_dir / "perfumes.parquet"
    if not bronze_path.exists():
        raise FileNotFoundError(f"Bronze perfumes parquet not found: {bronze_path}")

    logger.info("Loading Bronze perfumes from %s ...", bronze_path)
    raw_df = pd.read_parquet(bronze_path)

    # 1. Core identity & text normalization
    df = pd.DataFrame(index=raw_df.index)
    df["perfume_id"] = raw_df["id"].astype("int64").astype("string")
    df["kaggle_id"] = raw_df["id"].astype("Int64")
    df["slug"] = raw_df["slug"].fillna("").astype("string").str.strip()
    df["name"] = raw_df["name"].fillna("").astype("string").str.strip()
    df["brand"] = raw_df["brand"].fillna("").astype("string").str.strip()
    df["collection"] = raw_df["collection"].astype("string").str.strip()
    df["year"] = pd.to_numeric(raw_df["year"], errors="coerce").astype("Int64")
    invalid_year_mask = df["year"].notna() & ((df["year"] < 1700) | (df["year"] > 2030))
    if invalid_year_mask.any():
        logger.info("Nullifying %d out-of-range release years.", int(invalid_year_mask.sum()))
        df.loc[invalid_year_mask, "year"] = pd.NA

    df["gender"] = (
        raw_df["gender"]
        .fillna("unisex")
        .astype("string")
        .str.strip()
        .str.lower()
        .where(lambda s: s.isin(["male", "female", "unisex"]), "unisex")
    )
    df["perfumers"] = raw_df["perfumers"].fillna("").astype("string").str.strip()
    df["description"] = raw_df["description"].fillna("").astype("string").str.strip()
    df["concentration_type"] = pd.Series(
        [extract_concentration_type(n, d) for n, d in zip(df["name"], df["description"])],
        index=df.index,
        dtype="string",
    )
    df["source"] = "kaggle_fragrantica"
    df["source_lineage"] = pd.Series(["ledecanteur"] * len(df), index=df.index, dtype="string")

    # Normalized search & brand keys
    df["brand_normalized"] = [normalize_text(b) for b in df["brand"]]
    df["name_normalized"] = [normalize_text(n) for n in df["name"]]
    df["search_text"] = (
        df["brand_normalized"] + " " + df["name_normalized"]
    ).str.strip()
    df["is_oriental_house"] = df["brand_normalized"].isin(ORIENTAL_HOUSES)

    # 2. Recompute exact community performance scores from histograms
    rating_score, rating_votes = compute_weighted_histogram_average(
        raw_df, ["rating_b1", "rating_b2", "rating_b3", "rating_b4", "rating_b5"]
    )
    raw_rating_avg = pd.to_numeric(raw_df["rating_avg"], errors="coerce")
    df["rating_score"] = rating_score.fillna(raw_rating_avg.where(raw_rating_avg > 0, np.nan)).round(4)
    df["rating_votes"] = rating_votes

    longevity_score, longevity_votes = compute_weighted_histogram_average(
        raw_df,
        ["longevity_b1", "longevity_b2", "longevity_b3", "longevity_b4", "longevity_b5"],
    )
    df["longevity_score"] = longevity_score
    df["longevity_votes"] = longevity_votes

    sillage_score, sillage_votes = compute_weighted_histogram_average(
        raw_df,
        ["sillage_b1", "sillage_b2", "sillage_b3", "sillage_b4"],
    )
    df["sillage_score"] = sillage_score
    df["sillage_votes"] = sillage_votes

    price_value_score, price_value_votes = compute_weighted_histogram_average(
        raw_df,
        [
            "price_value_b1",
            "price_value_b2",
            "price_value_b3",
            "price_value_b4",
            "price_value_b5",
        ],
    )
    df["price_value_score"] = price_value_score
    df["price_value_votes"] = price_value_votes

    # Seasonality & Day/Night normalized proportions
    season_cols = ["winter", "spring", "summer", "autumn"]
    season_counts = raw_df[season_cols].fillna(0).clip(lower=0).astype("float64")
    season_total = season_counts.sum(axis=1)
    df["season_votes"] = season_total.astype("int64")
    for col in season_cols:
        pct = np.where(season_total > 0, season_counts[col] / season_total, np.nan)
        df[f"season_{col}_pct"] = pd.Series(pct, index=df.index, dtype="float64").round(4)

    season_idx = season_counts.to_numpy().argmax(axis=1)
    df["dominant_season"] = pd.Series(
        np.where(
            season_total.to_numpy() > 0,
            np.array(season_cols)[season_idx],
            None,
        ),
        index=df.index,
        dtype="string",
    )

    day_counts = raw_df[["day", "night"]].fillna(0).clip(lower=0).astype("float64")
    day_total = day_counts.sum(axis=1)
    df["daypart_votes"] = day_total.astype("int64")
    df["day_pct"] = pd.Series(
        np.where(day_total > 0, day_counts["day"] / day_total, np.nan),
        index=df.index,
        dtype="float64",
    ).round(4)
    df["night_pct"] = pd.Series(
        np.where(day_total > 0, day_counts["night"] / day_total, np.nan),
        index=df.index,
        dtype="float64",
    ).round(4)
    df["dominant_daypart"] = pd.Series(
        np.where(
            day_total.to_numpy() > 0,
            np.where(day_counts["day"] >= day_counts["night"], "day", "night"),
            None,
        ),
        index=df.index,
        dtype="string",
    )

    # Popularity & engagement signals
    df["have_count"] = raw_df["have"].fillna(0).clip(lower=0).astype("int64")
    df["had_count"] = raw_df["had"].fillna(0).clip(lower=0).astype("int64")
    df["want_count"] = raw_df["want"].fillna(0).clip(lower=0).astype("int64")
    df["people_count"] = raw_df["people"].fillna(0).clip(lower=0).astype("int64")
    df["popularity_magnitude"] = (
        pd.to_numeric(raw_df["magnitude"], errors="coerce").fillna(0).clip(lower=0).astype("int64")
    )

    # 3. Parse accords and notes pyramids
    logger.info("Parsing accords and olfactory pyramids for %d perfumes ...", len(raw_df))
    accords_dicts = [parse_weighted_pipe_field(v) for v in raw_df["accords"]]
    top_dicts = [parse_weighted_pipe_field(v) for v in raw_df["notes_top"]]
    mid_dicts = [parse_weighted_pipe_field(v) for v in raw_df["notes_middle"]]
    base_dicts = [parse_weighted_pipe_field(v) for v in raw_df["notes_base"]]
    flat_dicts = [parse_weighted_pipe_field(v) for v in raw_df["notes_flat"]]

    # 4. Brick 1: Olga gap-filling & deduplicated union
    df, accords_dicts, top_dicts, mid_dicts, base_dicts, flat_dicts, brick1_stats = _enrich_with_olga(
        df, accords_dicts, top_dicts, mid_dicts, base_dicts, flat_dicts, bronze_dir
    )

    # 5. Brick 3: Attach raw + canonical olfactory columns
    taxonomy = load_taxonomy(taxonomy_path)
    brick3_stats = _attach_olfactory_and_canonical_columns(
        df, accords_dicts, top_dicts, mid_dicts, base_dicts, flat_dicts, taxonomy
    )

    # 6. Quality / ML eligibility flags
    df["is_valid_longevity_target"] = (
        df["longevity_votes"] >= MIN_LONGEVITY_VOTES
    ) & df["longevity_score"].notna()
    df["is_valid_sillage_target"] = (
        df["sillage_votes"] >= MIN_SILLAGE_VOTES
    ) & df["sillage_score"].notna()
    df["is_valid_season_target"] = df["season_votes"] >= MIN_SEASON_VOTES
    df["is_valid_daypart_target"] = df["daypart_votes"] >= MIN_DAYPART_VOTES
    df["is_valid_rating"] = (df["rating_votes"] >= MIN_RATING_VOTES) & df["rating_score"].notna()
    df["has_olfactory_features"] = (df["note_count"] > 0) | (df["accord_count"] > 0)

    # 7. Merge custom oriental releases (if any)
    custom_releases = load_custom_releases(custom_releases_path)
    if custom_releases:
        custom_rows: list[dict[str, object]] = []
        for rel in custom_releases:
            all_notes = list(
                dict.fromkeys(
                    list(rel.notes_top.keys())
                    + list(rel.notes_middle.keys())
                    + list(rel.notes_base.keys())
                    + list(rel.notes_flat.keys())
                )
            )
            family = rel.olfactory_family or classify_olfactory_family(rel.accords)
            brand_norm = normalize_text(rel.brand)
            name_norm = normalize_text(rel.name)
            ct = taxonomy.canonicalize_dict(rel.notes_top)
            cm = taxonomy.canonicalize_dict(rel.notes_middle)
            cb = taxonomy.canonicalize_dict(rel.notes_base)
            cf = taxonomy.canonicalize_dict(rel.notes_flat)
            c_ids = taxonomy.canonicalize_list(all_notes)
            custom_rows.append(
                {
                    "perfume_id": rel.perfume_id,
                    "kaggle_id": pd.NA,
                    "slug": f"{slugify(rel.brand)}/{slugify(rel.name)}",
                    "name": rel.name.strip(),
                    "brand": rel.brand.strip(),
                    "collection": rel.collection,
                    "year": rel.year if rel.year is not None else pd.NA,
                    "gender": rel.gender,
                    "perfumers": "",
                    "description": rel.description or "",
                    "concentration_type": extract_concentration_type(rel.name, rel.description or ""),
                    "source": "custom_releases",
                    "source_lineage": "custom_releases",
                    "brand_normalized": brand_norm,
                    "name_normalized": name_norm,
                    "search_text": f"{brand_norm} {name_norm}".strip(),
                    "is_oriental_house": rel.is_oriental_house,
                    "accords_json": json.dumps(rel.accords, ensure_ascii=False),
                    "top_notes_json": json.dumps(rel.notes_top, ensure_ascii=False),
                    "middle_notes_json": json.dumps(rel.notes_middle, ensure_ascii=False),
                    "base_notes_json": json.dumps(rel.notes_base, ensure_ascii=False),
                    "flat_notes_json": json.dumps(rel.notes_flat, ensure_ascii=False),
                    "canonical_top_notes_json": json.dumps(ct, ensure_ascii=False),
                    "canonical_middle_notes_json": json.dumps(cm, ensure_ascii=False),
                    "canonical_base_notes_json": json.dumps(cb, ensure_ascii=False),
                    "canonical_flat_notes_json": json.dumps(cf, ensure_ascii=False),
                    "canonical_note_ids": c_ids,
                    "accord_names": list(rel.accords.keys()),
                    "top_note_names": list(rel.notes_top.keys()),
                    "middle_note_names": list(rel.notes_middle.keys()),
                    "base_note_names": list(rel.notes_base.keys()),
                    "flat_note_names": list(rel.notes_flat.keys()),
                    "all_note_names": all_notes,
                    "note_count": len(all_notes),
                    "accord_count": len(rel.accords),
                    "has_tiered_notes": bool(rel.notes_top or rel.notes_middle or rel.notes_base),
                    "notes_voted": any(
                        w > 0
                        for d in (rel.notes_top, rel.notes_middle, rel.notes_base, rel.notes_flat)
                        for w in d.values()
                    ),
                    "olfactory_family": family,
                    "rating_score": np.nan,
                    "rating_votes": 0,
                    "longevity_score": np.nan,
                    "longevity_votes": 0,
                    "sillage_score": np.nan,
                    "sillage_votes": 0,
                    "price_value_score": np.nan,
                    "price_value_votes": 0,
                    "season_votes": 0,
                    "season_winter_pct": np.nan,
                    "season_spring_pct": np.nan,
                    "season_summer_pct": np.nan,
                    "season_autumn_pct": np.nan,
                    "dominant_season": pd.NA,
                    "daypart_votes": 0,
                    "day_pct": np.nan,
                    "night_pct": np.nan,
                    "dominant_daypart": pd.NA,
                    "have_count": 0,
                    "had_count": 0,
                    "want_count": 0,
                    "people_count": 0,
                    "popularity_magnitude": 0,
                    "is_valid_longevity_target": False,
                    "is_valid_sillage_target": False,
                    "is_valid_season_target": False,
                    "is_valid_daypart_target": False,
                    "is_valid_rating": False,
                    "has_olfactory_features": bool(all_notes or rel.accords),
                }
            )
        custom_df = pd.DataFrame(custom_rows)
        df = pd.concat(
            [df[~df["perfume_id"].isin(custom_df["perfume_id"])], custom_df],
            ignore_index=True,
        )

    # 8. Brick 2: Conservative e-commerce pricing join (NULL / 'none' when unmatched)
    df["estimated_price_eur"] = np.nan
    df["price_per_100ml_eur"] = np.nan
    df["price_min_eur"] = np.nan
    df["price_max_eur"] = np.nan
    df["price_sample_count"] = pd.Series(0, index=df.index, dtype="int32")
    df["price_confidence"] = pd.Series("none", index=df.index, dtype="string")

    brick2_stats: dict[str, int] = {
        "matched_perfumes": 0,
        "high_confidence": 0,
        "medium_confidence": 0,
        "oriental_matched": 0,
        "concentrations_recovered": 0,
        "hf_10ml_matched": 0,
    }
    ecom_path = bronze_dir / "ecommerce_listings.parquet"
    if ecom_path.exists():
        ecom_raw = pd.read_parquet(ecom_path)
        price_matches = match_prices_to_perfumes(df, ecom_raw, fx_rates_path=fx_rates_path)
        if not price_matches.empty:
            pm_indexed = price_matches.set_index("perfume_id")
            matched_mask = df["perfume_id"].isin(pm_indexed.index)
            matched_ids = df.loc[matched_mask, "perfume_id"]
            df.loc[matched_mask, "estimated_price_eur"] = matched_ids.map(pm_indexed["estimated_price_eur"]).to_numpy(dtype=float)
            df.loc[matched_mask, "price_per_100ml_eur"] = matched_ids.map(pm_indexed["price_per_100ml_eur"]).to_numpy(dtype=float)
            df.loc[matched_mask, "price_min_eur"] = matched_ids.map(pm_indexed["price_min_eur"]).to_numpy(dtype=float)
            df.loc[matched_mask, "price_max_eur"] = matched_ids.map(pm_indexed["price_max_eur"]).to_numpy(dtype=float)
            df.loc[matched_mask, "price_sample_count"] = matched_ids.map(pm_indexed["price_sample_count"]).to_numpy(dtype="int32")
            df.loc[matched_mask, "price_confidence"] = matched_ids.map(pm_indexed["price_confidence"]).astype("string").to_numpy()

            # Recover missing concentration when high-confidence e-commerce listings agree
            inferred_conc = matched_ids.map(pm_indexed["inferred_concentration"])
            can_recover = (df.loc[matched_mask, "concentration_type"] == "unknown") & inferred_conc.notna()
            if can_recover.any():
                recover_idx = can_recover[can_recover].index
                df.loc[recover_idx, "concentration_type"] = inferred_conc.loc[recover_idx].astype("string")
                brick2_stats["concentrations_recovered"] = int(len(recover_idx))

    # Brick 4: Verified 2026 EUR retail prices from Hugging Face `10ml/perfume-dupe-prices` (CC BY 4.0)
    # Takes priority over 2024 eBay US listings because prices are verified EU retail in EUR (Oct 2026).
    hf_10ml_csv = RAW_HF_10ML_DIR / "dupe_price_gap_2026.csv"
    if hf_10ml_csv.exists():
        hf_matches = match_10ml_retail_prices(df, csv_path=hf_10ml_csv)
        if not hf_matches.empty:
            hf_indexed = hf_matches.set_index("perfume_id")
            hf_mask = df["perfume_id"].isin(hf_indexed.index)
            hf_ids = df.loc[hf_mask, "perfume_id"]
            df.loc[hf_mask, "estimated_price_eur"] = hf_ids.map(hf_indexed["estimated_price_eur"]).to_numpy(dtype=float)
            df.loc[hf_mask, "price_per_100ml_eur"] = hf_ids.map(hf_indexed["price_per_100ml_eur"]).to_numpy(dtype=float)
            df.loc[hf_mask, "price_min_eur"] = hf_ids.map(hf_indexed["price_min_eur"]).to_numpy(dtype=float)
            df.loc[hf_mask, "price_max_eur"] = hf_ids.map(hf_indexed["price_max_eur"]).to_numpy(dtype=float)
            df.loc[hf_mask, "price_sample_count"] = hf_ids.map(hf_indexed["price_sample_count"]).to_numpy(dtype="int32")
            df.loc[hf_mask, "price_confidence"] = hf_ids.map(hf_indexed["price_confidence"]).astype("string").to_numpy()
            brick2_stats["hf_10ml_matched"] = int(hf_mask.sum())

    priced_mask = df["price_per_100ml_eur"].notna()
    brick2_stats["matched_perfumes"] = int(priced_mask.sum())
    brick2_stats["high_confidence"] = int((df["price_confidence"] == "high").sum())
    brick2_stats["medium_confidence"] = int((df["price_confidence"] == "medium").sum())
    brick2_stats["oriental_matched"] = int((priced_mask & df["is_oriental_house"]).sum())

    # Final safety checks
    df = df[df["name"].str.len() > 0].reset_index(drop=True)
    assert df["perfume_id"].is_unique, "Silver perfume_id must be unique!"
    assert set(df["olfactory_family"].unique()).issubset(set(OLFACTORY_FAMILIES)), (
        "Invalid olfactory_family detected!"
    )

    silver_dir.mkdir(parents=True, exist_ok=True)
    out_path = silver_dir / "perfumes_cleaned.parquet"
    df.to_parquet(out_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Silver perfumes_cleaned: %d rows (%d oriental houses, %d priced) -> %s (%.2f MB)",
        len(df),
        int(df["is_oriental_house"].sum()),
        brick2_stats["matched_perfumes"],
        out_path,
        out_path.stat().st_size / 1e6,
    )
    enrichment_stats = {
        "brick1_olga": brick1_stats,
        "brick2_pricing": brick2_stats,
        "brick3_taxonomy": brick3_stats,
    }
    return df, enrichment_stats


def build_silver_similar_edges(
    silver_perfumes: pd.DataFrame,
    bronze_dir: Path = BRONZE_DATA_DIR,
    silver_dir: Path = SILVER_DATA_DIR,
) -> Path | None:
    """Clean, deduplicate, and enrich community similarity edges."""
    bronze_edges_path = bronze_dir / "similar_edges.parquet"
    if not bronze_edges_path.exists():
        logger.warning("Bronze similar_edges not found; skipping.")
        return None

    edges = pd.read_parquet(bronze_edges_path)
    edges = edges[edges["source_id"] != edges["target_id"]].copy()
    edges["total_votes"] = edges["up_votes"] + edges["down_votes"]
    edges = (
        edges.sort_values("total_votes", ascending=False)
        .drop_duplicates(subset=["source_id", "target_id"], keep="first")
        .reset_index(drop=True)
    )

    edges["source_perfume_id"] = edges["source_id"].astype("string")
    edges["target_perfume_id"] = edges["target_id"].astype("string")
    edges["net_votes"] = edges["up_votes"] - edges["down_votes"]
    edges["approval_ratio"] = np.where(
        edges["total_votes"] > 0,
        edges["up_votes"] / edges["total_votes"],
        0.0,
    ).round(4)

    lookup = silver_perfumes[
        ["perfume_id", "brand", "name", "is_oriental_house", "olfactory_family"]
    ]
    edges = edges.merge(
        lookup.rename(
            columns={
                "perfume_id": "source_perfume_id",
                "brand": "source_brand",
                "name": "source_name",
                "is_oriental_house": "source_is_oriental",
                "olfactory_family": "source_family",
            }
        ),
        on="source_perfume_id",
        how="inner",
    ).merge(
        lookup.rename(
            columns={
                "perfume_id": "target_perfume_id",
                "brand": "target_brand",
                "name": "target_name",
                "is_oriental_house": "target_is_oriental",
                "olfactory_family": "target_family",
            }
        ),
        on="target_perfume_id",
        how="inner",
    )

    out_path = silver_dir / "similar_edges_cleaned.parquet"
    edges.to_parquet(out_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Silver similar_edges_cleaned: %d edges (%d pointing to oriental houses) -> %s (%.2f MB)",
        len(edges),
        int(edges["target_is_oriental"].sum()),
        out_path,
        out_path.stat().st_size / 1e6,
    )
    return out_path


def build_silver_curated_dupes(
    silver_perfumes: pd.DataFrame,
    curated_dupes_path: Path = CURATED_DUPES_PATH,
    silver_dir: Path = SILVER_DATA_DIR,
) -> tuple[Path | None, dict[str, int]]:
    """Brick 3: Validate and resolve curated Oriental dupe ground truth against Silver catalog."""
    stats = {"total_rows": 0, "resolved_rows": 0, "unique_references": 0, "unique_dupes": 0}
    if not curated_dupes_path.exists():
        logger.warning("Curated dupes CSV not found at %s; skipping.", curated_dupes_path)
        return None, stats

    gt = pd.read_csv(curated_dupes_path, dtype={"reference_perfume_id": str, "dupe_perfume_id": str})
    stats["total_rows"] = int(len(gt))
    gt["reference_perfume_id"] = gt["reference_perfume_id"].str.strip()
    gt["dupe_perfume_id"] = gt["dupe_perfume_id"].str.strip()
    gt["relevance_score"] = pd.to_numeric(gt["relevance_score"], errors="coerce").fillna(1).astype("int32")

    lookup = silver_perfumes[
        [
            "perfume_id",
            "brand",
            "name",
            "olfactory_family",
            "concentration_type",
            "is_oriental_house",
            "price_per_100ml_eur",
            "price_confidence",
        ]
    ]

    resolved = gt.merge(
        lookup.rename(
            columns={
                "perfume_id": "reference_perfume_id",
                "brand": "catalog_reference_brand",
                "name": "catalog_reference_name",
                "olfactory_family": "reference_family",
                "concentration_type": "reference_concentration",
                "is_oriental_house": "reference_is_oriental",
                "price_per_100ml_eur": "reference_price_100ml_eur",
                "price_confidence": "reference_price_confidence",
            }
        ),
        on="reference_perfume_id",
        how="inner",
    ).merge(
        lookup.rename(
            columns={
                "perfume_id": "dupe_perfume_id",
                "brand": "catalog_dupe_brand",
                "name": "catalog_dupe_name",
                "olfactory_family": "dupe_family",
                "concentration_type": "catalog_dupe_concentration",
                "is_oriental_house": "dupe_is_oriental",
                "price_per_100ml_eur": "dupe_price_100ml_eur",
                "price_confidence": "dupe_price_confidence",
            }
        ),
        on="dupe_perfume_id",
        how="inner",
    )

    stats["resolved_rows"] = int(len(resolved))
    stats["unique_references"] = int(resolved["reference_perfume_id"].nunique()) if len(resolved) else 0
    stats["unique_dupes"] = int(resolved["dupe_perfume_id"].nunique()) if len(resolved) else 0

    out_path = silver_dir / "curated_dupes_resolved.parquet"
    resolved.to_parquet(out_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Silver curated_dupes_resolved: %d / %d pairs resolved (%d unique refs, %d unique dupes) -> %s",
        stats["resolved_rows"],
        stats["total_rows"],
        stats["unique_references"],
        stats["unique_dupes"],
        out_path,
    )
    return out_path, stats


def run_silver(
    bronze_dir: Path = BRONZE_DATA_DIR,
    silver_dir: Path = SILVER_DATA_DIR,
    custom_releases_path: Path = CUSTOM_RELEASES_PATH,
    taxonomy_path: Path = NOTES_TAXONOMY_PATH,
    curated_dupes_path: Path = CURATED_DUPES_PATH,
    fx_rates_path: Path = FX_RATES_PATH,
) -> dict[str, object]:
    """Execute the full Silver cleaning and 3-Brick enrichment layer."""
    silver_perfumes, enrichment_stats = build_silver_perfumes(
        bronze_dir=bronze_dir,
        silver_dir=silver_dir,
        custom_releases_path=custom_releases_path,
        taxonomy_path=taxonomy_path,
        fx_rates_path=fx_rates_path,
    )
    edges_path = build_silver_similar_edges(silver_perfumes, bronze_dir, silver_dir)
    curated_path, curated_stats = build_silver_curated_dupes(
        silver_perfumes, curated_dupes_path=curated_dupes_path, silver_dir=silver_dir
    )

    metadata = {
        "layer": "silver",
        "built_at_utc": datetime.now(timezone.utc).isoformat(),
        "perfumes_rows": int(len(silver_perfumes)),
        "oriental_house_perfumes": int(silver_perfumes["is_oriental_house"].sum()),
        "olfactory_family_counts": {
            str(k): int(v)
            for k, v in silver_perfumes["olfactory_family"].value_counts().items()
        },
        "valid_longevity_targets": int(silver_perfumes["is_valid_longevity_target"].sum()),
        "valid_sillage_targets": int(silver_perfumes["is_valid_sillage_target"].sum()),
        "valid_season_targets": int(silver_perfumes["is_valid_season_target"].sum()),
        "similar_edges_path": edges_path.name if edges_path else None,
        "curated_dupes_path": curated_path.name if curated_path else None,
        "curated_dupes_stats": curated_stats,
        "enrichment": enrichment_stats,
    }
    meta_path = silver_dir / "silver_metadata.json"
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    logger.info("Silver layer complete. Metadata -> %s", meta_path)
    return metadata


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build Silver cleaned tables from Bronze.")
    parser.add_argument("--bronze-dir", type=Path, default=BRONZE_DATA_DIR)
    parser.add_argument("--silver-dir", type=Path, default=SILVER_DATA_DIR)
    parser.add_argument("--custom-releases", type=Path, default=CUSTOM_RELEASES_PATH)
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    run_silver(
        bronze_dir=args.bronze_dir,
        silver_dir=args.silver_dir,
        custom_releases_path=args.custom_releases,
    )
