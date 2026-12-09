"""Step 2 (Silver Layer): Clean, normalize, enrich, and merge custom releases.

Reads:
  - data/bronze/perfumes.parquet
  - data/bronze/similar_edges.parquet (optional)
  - data/custom_releases.json

Writes:
  - data/silver/perfumes_cleaned.parquet
  - data/silver/similar_edges_cleaned.parquet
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
from typing import Literal

import numpy as np
import pandas as pd
from pydantic import BaseModel, Field

from config import (
    ACCORD_TO_FAMILY,
    BRONZE_DATA_DIR,
    CUSTOM_RELEASES_PATH,
    MIN_DAYPART_VOTES,
    MIN_LONGEVITY_VOTES,
    MIN_RATING_VOTES,
    MIN_SEASON_VOTES,
    MIN_SILLAGE_VOTES,
    OLFACTORY_FAMILIES,
    ORIENTAL_HOUSES,
    SILVER_DATA_DIR,
)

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


def build_silver_perfumes(
    bronze_dir: Path = BRONZE_DATA_DIR,
    silver_dir: Path = SILVER_DATA_DIR,
    custom_releases_path: Path = CUSTOM_RELEASES_PATH,
) -> pd.DataFrame:
    """Clean, normalize, enrich Bronze perfumes, and merge custom releases."""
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
    # Clean implausible release years (keep null if outside [1700, 2030])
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

    # Normalized search & brand keys
    df["brand_normalized"] = [normalize_text(b) for b in df["brand"]]
    df["name_normalized"] = [normalize_text(n) for n in df["name"]]
    df["search_text"] = (
        df["brand_normalized"] + " " + df["name_normalized"]
    ).str.strip()
    df["is_oriental_house"] = df["brand_normalized"].isin(ORIENTAL_HOUSES)

    # 2. Parse accords and notes pyramids (handling SCHEMA.md all-zero weight rule)
    logger.info("Parsing accords and olfactory pyramids for %d perfumes ...", len(raw_df))
    accords_dicts = [parse_weighted_pipe_field(v) for v in raw_df["accords"]]
    top_dicts = [parse_weighted_pipe_field(v) for v in raw_df["notes_top"]]
    mid_dicts = [parse_weighted_pipe_field(v) for v in raw_df["notes_middle"]]
    base_dicts = [parse_weighted_pipe_field(v) for v in raw_df["notes_base"]]
    flat_dicts = [parse_weighted_pipe_field(v) for v in raw_df["notes_flat"]]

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

    all_note_names: list[list[str]] = []
    notes_voted_flags: list[bool] = []
    has_tiered_flags: list[bool] = []
    note_counts: list[int] = []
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

    df["all_note_names"] = all_note_names
    df["note_count"] = pd.Series(note_counts, dtype="int32")
    df["accord_count"] = pd.Series([len(d) for d in accords_dicts], dtype="int32")
    df["has_tiered_notes"] = has_tiered_flags
    df["notes_voted"] = notes_voted_flags

    # 3. Classify into the 5 standardized Supabase olfactory families
    df["olfactory_family"] = [classify_olfactory_family(d) for d in accords_dicts]

    # 4. Recompute exact community performance scores from histograms
    rating_score, rating_votes = compute_weighted_histogram_average(
        raw_df, ["rating_b1", "rating_b2", "rating_b3", "rating_b4", "rating_b5"]
    )
    # Fallback to index rating_avg only when histogram is empty and rating_avg > 0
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

    # 5. Seasonality & Day/Night normalized proportions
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

    # 6. Popularity & engagement signals
    df["have_count"] = raw_df["have"].fillna(0).clip(lower=0).astype("int64")
    df["had_count"] = raw_df["had"].fillna(0).clip(lower=0).astype("int64")
    df["want_count"] = raw_df["want"].fillna(0).clip(lower=0).astype("int64")
    df["people_count"] = raw_df["people"].fillna(0).clip(lower=0).astype("int64")
    df["popularity_magnitude"] = (
        pd.to_numeric(raw_df["magnitude"], errors="coerce").fillna(0).clip(lower=0).astype("int64")
    )

    # 7. Quality / ML eligibility flags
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

    # 8. Merge custom oriental releases (if any)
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
                    "brand_normalized": brand_norm,
                    "name_normalized": name_norm,
                    "search_text": f"{brand_norm} {name_norm}".strip(),
                    "is_oriental_house": rel.is_oriental_house,
                    "accords_json": json.dumps(rel.accords, ensure_ascii=False),
                    "top_notes_json": json.dumps(rel.notes_top, ensure_ascii=False),
                    "middle_notes_json": json.dumps(rel.notes_middle, ensure_ascii=False),
                    "base_notes_json": json.dumps(rel.notes_base, ensure_ascii=False),
                    "flat_notes_json": json.dumps(rel.notes_flat, ensure_ascii=False),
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
        # Ensure custom_releases override if an identical perfume_id exists
        df = pd.concat(
            [df[~df["perfume_id"].isin(custom_df["perfume_id"])], custom_df],
            ignore_index=True,
        )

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
        "Wrote Silver perfumes_cleaned: %d rows (%d oriental houses) -> %s (%.2f MB)",
        len(df),
        int(df["is_oriental_house"].sum()),
        out_path,
        out_path.stat().st_size / 1e6,
    )
    return df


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
    # Remove self-loops and keep max vote record on duplicates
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

    # Join perfume attributes to flag Oriental dupe targets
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


def run_silver(
    bronze_dir: Path = BRONZE_DATA_DIR,
    silver_dir: Path = SILVER_DATA_DIR,
    custom_releases_path: Path = CUSTOM_RELEASES_PATH,
) -> dict[str, object]:
    """Execute the full Silver cleaning and enrichment layer."""
    silver_perfumes = build_silver_perfumes(bronze_dir, silver_dir, custom_releases_path)
    edges_path = build_silver_similar_edges(silver_perfumes, bronze_dir, silver_dir)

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
