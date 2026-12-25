"""Step 3 (Gold Layer): Build consumer-ready Parquet data products & DuckDB warehouse.

Reads:
  - data/silver/perfumes_cleaned.parquet
  - data/silver/similar_edges_cleaned.parquet (optional)
  - data/silver/curated_dupes_resolved.parquet (optional Brick 3)

Writes:
  - data/gold/catalog_perfumes.parquet         -> consumed by services/catalog-api
  - data/gold/similarity_corpus.parquet        -> consumed by train_similarity.py & ml-service
  - data/gold/ml_performance_dataset.parquet   -> consumed by train_performance.py (CatBoost + SHAP)
  - data/gold/dupe_eval_ground_truth.parquet   -> offline Recall@K / NDCG@K community benchmark
  - data/gold/dupe_curated_ground_truth.parquet -> Brick 3 curated Oriental dupe benchmark (Precision@K / NDCG@K)
  - data/gold/notes_catalog.parquet            -> canonical ingredient vocabulary & French UI metadata
  - data/gold/mirat_oud.duckdb                 -> analytical DuckDB warehouse
  - data/gold/quality_report.json              -> automated pipeline quality report
"""

from __future__ import annotations

import argparse
import json
import logging
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import duckdb
import pandas as pd

from build_silver import normalize_text, slugify
from config import (
    DUCKDB_PATH,
    GOLD_DATA_DIR,
    NOTES_TAXONOMY_PATH,
    OLFACTORY_FAMILIES,
    PUBCHEM_MOLECULES_REF_PATH,
    RAW_HF_SCENTO_DIR,
    RAW_PUBCHEM_DIR,
    SILVER_DATA_DIR,
)
from taxonomy import load_taxonomy

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.build_gold")

CATALOG_COLUMNS = [
    "perfume_id",
    "slug",
    "name",
    "brand",
    "brand_normalized",
    "name_normalized",
    "search_text",
    "collection",
    "year",
    "gender",
    "concentration_type",
    "perfumers",
    "description",
    "source",
    "source_lineage",
    "is_oriental_house",
    "olfactory_family",
    "accords_json",
    "top_notes_json",
    "middle_notes_json",
    "base_notes_json",
    "flat_notes_json",
    "canonical_top_notes_json",
    "canonical_middle_notes_json",
    "canonical_base_notes_json",
    "canonical_flat_notes_json",
    "canonical_note_ids",
    "accord_names",
    "top_note_names",
    "middle_note_names",
    "base_note_names",
    "flat_note_names",
    "all_note_names",
    "note_count",
    "accord_count",
    "has_tiered_notes",
    "notes_voted",
    "rating_score",
    "rating_votes",
    "longevity_score",
    "longevity_votes",
    "sillage_score",
    "sillage_votes",
    "price_value_score",
    "price_value_votes",
    "estimated_price_eur",
    "price_per_100ml_eur",
    "price_min_eur",
    "price_max_eur",
    "price_sample_count",
    "price_confidence",
    "season_winter_pct",
    "season_spring_pct",
    "season_summer_pct",
    "season_autumn_pct",
    "season_votes",
    "dominant_season",
    "day_pct",
    "night_pct",
    "daypart_votes",
    "dominant_daypart",
    "popularity_magnitude",
    "people_count",
]

SIMILARITY_COLUMNS = [
    "perfume_id",
    "slug",
    "name",
    "brand",
    "brand_normalized",
    "year",
    "gender",
    "concentration_type",
    "source_lineage",
    "is_oriental_house",
    "olfactory_family",
    "accords_json",
    "top_notes_json",
    "middle_notes_json",
    "base_notes_json",
    "flat_notes_json",
    "canonical_top_notes_json",
    "canonical_middle_notes_json",
    "canonical_base_notes_json",
    "canonical_flat_notes_json",
    "canonical_note_ids",
    "all_note_names",
    "accord_names",
    "has_tiered_notes",
    "notes_voted",
    "rating_score",
    "rating_votes",
    "longevity_score",
    "sillage_score",
    "estimated_price_eur",
    "price_per_100ml_eur",
    "price_confidence",
    "popularity_magnitude",
]

ML_PERFORMANCE_COLUMNS = [
    "perfume_id",
    "brand",
    "brand_normalized",
    "year",
    "gender",
    "concentration_type",
    "source_lineage",
    "is_oriental_house",
    "olfactory_family",
    "accords_json",
    "top_notes_json",
    "middle_notes_json",
    "base_notes_json",
    "flat_notes_json",
    "canonical_top_notes_json",
    "canonical_middle_notes_json",
    "canonical_base_notes_json",
    "canonical_flat_notes_json",
    "note_count",
    "accord_count",
    "has_tiered_notes",
    "notes_voted",
    "longevity_score",
    "longevity_votes",
    "is_valid_longevity_target",
    "sillage_score",
    "sillage_votes",
    "is_valid_sillage_target",
    "season_winter_pct",
    "season_spring_pct",
    "season_summer_pct",
    "season_autumn_pct",
    "season_votes",
    "dominant_season",
    "is_valid_season_target",
    "day_pct",
    "night_pct",
    "daypart_votes",
    "dominant_daypart",
    "is_valid_daypart_target",
]


def build_notes_catalog(
    silver_df: pd.DataFrame,
    taxonomy_path: Path = NOTES_TAXONOMY_PATH,
) -> pd.DataFrame:
    """Aggregate distinct notes by slug and enrich with Brick 3 canonical French UI metadata."""
    taxonomy = load_taxonomy(taxonomy_path)

    total_counter: Counter[str] = Counter()
    top_counter: Counter[str] = Counter()
    middle_counter: Counter[str] = Counter()
    base_counter: Counter[str] = Counter()
    flat_counter: Counter[str] = Counter()

    for notes in silver_df["all_note_names"]:
        total_counter.update(notes)
    for notes in silver_df["top_note_names"]:
        top_counter.update(notes)
    for notes in silver_df["middle_note_names"]:
        middle_counter.update(notes)
    for notes in silver_df["base_note_names"]:
        base_counter.update(notes)
    for notes in silver_df["flat_note_names"]:
        flat_counter.update(notes)

    by_slug: dict[str, dict[str, object]] = {}
    for note_name, freq in total_counter.most_common():
        slug = slugify(note_name)
        if not slug:
            continue
        if slug not in by_slug:
            by_slug[slug] = {
                "note_name": note_name,
                "note_slug": slug,
                "aliases": [note_name],
                "perfume_count": 0,
                "top_count": 0,
                "middle_count": 0,
                "base_count": 0,
                "flat_count": 0,
            }
        else:
            by_slug[slug]["aliases"].append(note_name)
        by_slug[slug]["perfume_count"] += int(freq)
        by_slug[slug]["top_count"] += int(top_counter[note_name])
        by_slug[slug]["middle_count"] += int(middle_counter[note_name])
        by_slug[slug]["base_count"] += int(base_counter[note_name])
        by_slug[slug]["flat_count"] += int(flat_counter[note_name])

    # Optional Brick 4 enrichment from Hugging Face `scento/perfume-database` materials.csv (CC BY 4.0)
    scento_materials_by_key: dict[str, dict[str, str]] = {}
    scento_mat_path = RAW_HF_SCENTO_DIR / "materials.csv"
    if scento_mat_path.exists():
        try:
            sm_df = pd.read_csv(scento_mat_path)
            for sm in sm_df.itertuples(index=False):
                m_name = normalize_text(getattr(sm, "name", ""))
                meta = {
                    "material_origin": str(getattr(sm, "origin", "") or "unknown").strip().lower() or "unknown",
                    "material_family": str(getattr(sm, "material_family", "") or "").strip(),
                    "scent_description": str(getattr(sm, "smell", "") or "").strip()[:300],
                }
                if m_name and m_name not in scento_materials_by_key:
                    scento_materials_by_key[m_name] = meta
                raw_aliases = str(getattr(sm, "aliases", "") or "")
                for al in raw_aliases.split(","):
                    al_norm = normalize_text(al)
                    if al_norm and al_norm not in scento_materials_by_key:
                        scento_materials_by_key[al_norm] = meta
        except Exception as exc:  # noqa: BLE001
            logger.warning("Could not load Scento materials.csv (%s); proceeding without it.", exc)

    rows = []
    for entry in sorted(by_slug.values(), key=lambda r: -int(r["perfume_count"])):
        tier_counts = {
            "top": int(entry["top_count"]),
            "middle": int(entry["middle_count"]),
            "base": int(entry["base_count"]),
        }
        primary_tier = max(tier_counts.items(), key=lambda x: x[1])[0]
        resolved = taxonomy.resolve(str(entry["note_name"]))
        asset_path = resolved.asset_path or f"/ingredients/{entry['note_slug']}.webp"
        s_meta = (
            scento_materials_by_key.get(normalize_text(str(entry["note_name"])))
            or scento_materials_by_key.get(normalize_text(resolved.canonical_id.replace("_", " ")))
            or {}
        )
        rows.append(
            {
                "note_name": entry["note_name"],
                "note_slug": entry["note_slug"],
                "canonical_id": resolved.canonical_id,
                "label_fr": resolved.label_fr,
                "facet_fr": resolved.facet_fr,
                "volatility_score": resolved.volatility_score,
                "olfactory_family": resolved.olfactory_family,
                "orb_color_hex": resolved.orb_color_hex,
                "is_taxonomy_mapped": resolved.is_mapped,
                "aliases": entry["aliases"],
                "perfume_count": int(entry["perfume_count"]),
                "top_count": int(entry["top_count"]),
                "middle_count": int(entry["middle_count"]),
                "base_count": int(entry["base_count"]),
                "flat_count": int(entry["flat_count"]),
                "primary_tier": primary_tier,
                "asset_path": asset_path,
                "material_origin": s_meta.get("material_origin", "unknown"),
                "material_family": s_meta.get("material_family", ""),
                "scent_description": s_meta.get("scent_description", ""),
            }
        )

    return pd.DataFrame(rows)


def build_note_molecules_table(
    taxonomy_path: Path = NOTES_TAXONOMY_PATH,
    pubchem_live_path: Path = RAW_PUBCHEM_DIR / "pubchem_note_molecules.json",
    pubchem_ref_path: Path = PUBCHEM_MOLECULES_REF_PATH,
) -> pd.DataFrame:
    """Brick 4: Build `gold.note_molecules` linking canonical concepts to PubChem PUG-REST data."""
    taxonomy = load_taxonomy(taxonomy_path)
    src_path = pubchem_live_path if pubchem_live_path.exists() else pubchem_ref_path
    by_cid: dict[str, dict[str, object]] = {}
    if src_path.exists():
        payload = json.loads(src_path.read_text(encoding="utf-8"))
        for rec in payload.get("molecules") or []:
            by_cid[str(rec["canonical_id"])] = rec

    rows: list[dict[str, object]] = []
    for cid, note in sorted(taxonomy.by_id.items()):
        mol = by_cid.get(cid)
        if not mol:
            continue
        rows.append(
            {
                "canonical_id": cid,
                "label_fr": note.label_fr,
                "olfactory_family": note.olfactory_family,
                "default_tier": note.default_tier,
                "volatility_score": float(note.volatility_score),
                "pubchem_cid": int(mol["pubchem_cid"]),
                "molecule_name": str(mol["molecule_name"]),
                "pubchem_title": str(mol.get("pubchem_title") or mol["molecule_name"]),
                "inchikey": str(mol.get("inchikey") or ""),
                "cas_number": str(mol.get("cas_number") or ""),
                "pyrfume_descriptors": str(mol.get("pyrfume_descriptors") or ""),
                "molecular_formula": str(mol.get("molecular_formula") or ""),
                "molecular_weight": float(mol["molecular_weight"]),
                "xlogp": float(mol["xlogp"]) if mol.get("xlogp") is not None else None,
                "tpsa": float(mol["tpsa"]) if mol.get("tpsa") is not None else None,
                "source": "PubChem PUG-REST (NIH) + Pyrfume (GoodScents)",
            }
        )
    return pd.DataFrame(rows)


def build_houses_metadata_table(
    scento_houses_path: Path = RAW_HF_SCENTO_DIR / "houses.csv",
) -> pd.DataFrame:
    """Brick 4: Build `gold.houses_metadata` from Hugging Face `scento/perfume-database` (CC BY 4.0)."""
    cols = [
        "brand_normalized",
        "house_id",
        "house_name",
        "country",
        "founded_year",
        "house_type",
        "portrait",
        "scento_perfume_count",
        "attribution",
    ]
    if not scento_houses_path.exists():
        return pd.DataFrame(columns=cols)

    raw = pd.read_csv(scento_houses_path)
    rows: list[dict[str, object]] = []
    seen: set[str] = set()
    for r in raw.itertuples(index=False):
        name = str(getattr(r, "name", "") or "").strip()
        b_norm = normalize_text(name)
        if not b_norm or b_norm in seen:
            continue
        seen.add(b_norm)
        founded_raw = pd.to_numeric(getattr(r, "founded", None), errors="coerce")
        p_count_raw = pd.to_numeric(getattr(r, "perfume_count", None), errors="coerce")
        rows.append(
            {
                "brand_normalized": b_norm,
                "house_id": str(getattr(r, "id", "") or "").strip(),
                "house_name": name,
                "country": str(getattr(r, "country", "") or "").strip(),
                "founded_year": int(founded_raw) if pd.notna(founded_raw) else None,
                "house_type": str(getattr(r, "type", "") or "unknown").strip().lower(),
                "portrait": str(getattr(r, "portrait", "") or "").strip()[:500],
                "scento_perfume_count": int(p_count_raw) if pd.notna(p_count_raw) else 0,
                "attribution": "Scento (https://huggingface.co/datasets/scento/perfume-database), CC BY 4.0",
            }
        )
    return pd.DataFrame(rows, columns=cols)


def build_dupe_ground_truth(
    silver_dir: Path,
    min_up_votes: int = 5,
    min_approval_ratio: float = 0.65,
) -> pd.DataFrame:
    """Build high-confidence reference -> oriental dupe pairs for offline evaluation."""
    edges_path = silver_dir / "similar_edges_cleaned.parquet"
    if not edges_path.exists():
        logger.warning("Silver similar_edges not found; creating empty dupe ground truth.")
        return pd.DataFrame(
            columns=[
                "reference_perfume_id",
                "reference_brand",
                "reference_name",
                "reference_is_oriental",
                "reference_family",
                "dupe_perfume_id",
                "dupe_brand",
                "dupe_name",
                "dupe_family",
                "up_votes",
                "down_votes",
                "net_votes",
                "approval_ratio",
            ]
        )

    edges = pd.read_parquet(edges_path)
    mask = (
        edges["target_is_oriental"]
        & (edges["source_brand"].str.lower() != edges["target_brand"].str.lower())
        & (edges["up_votes"] >= min_up_votes)
        & (edges["approval_ratio"] >= min_approval_ratio)
    )
    gt = edges.loc[
        mask,
        [
            "source_perfume_id",
            "source_brand",
            "source_name",
            "source_is_oriental",
            "source_family",
            "target_perfume_id",
            "target_brand",
            "target_name",
            "target_family",
            "up_votes",
            "down_votes",
            "net_votes",
            "approval_ratio",
        ],
    ].rename(
        columns={
            "source_perfume_id": "reference_perfume_id",
            "source_brand": "reference_brand",
            "source_name": "reference_name",
            "source_is_oriental": "reference_is_oriental",
            "source_family": "reference_family",
            "target_perfume_id": "dupe_perfume_id",
            "target_brand": "dupe_brand",
            "target_name": "dupe_name",
            "target_family": "dupe_family",
        }
    )
    return gt.sort_values(["net_votes", "approval_ratio"], ascending=[False, False]).reset_index(
        drop=True
    )


def build_curated_dupe_ground_truth(silver_dir: Path) -> pd.DataFrame:
    """Load Brick 3 resolved curated Oriental dupe pairs for Gold materialization."""
    curated_path = silver_dir / "curated_dupes_resolved.parquet"
    if not curated_path.exists():
        return pd.DataFrame(
            columns=[
                "pair_id",
                "reference_perfume_id",
                "reference_brand",
                "reference_name",
                "reference_family",
                "dupe_perfume_id",
                "dupe_brand",
                "dupe_name",
                "dupe_family",
                "dupe_concentration",
                "match_grade",
                "relevance_score",
                "verified_source",
                "notes_comment",
                "reference_price_100ml_eur",
                "dupe_price_100ml_eur",
            ]
        )
    df = pd.read_parquet(curated_path)
    return df.sort_values(["relevance_score", "pair_id"], ascending=[False, True]).reset_index(drop=True)


def build_gold_duckdb_warehouse(
    gold_dir: Path = GOLD_DATA_DIR,
    duckdb_path: Path = DUCKDB_PATH,
) -> dict[str, object]:
    """Materialize an analytical DuckDB warehouse (`mirat_oud.duckdb`) from Gold Parquets.

    Uses atomic temp-file replacement so read-only consumers (`catalog-api`) never
    observe a partially written database file.
    """
    duckdb_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = duckdb_path.with_suffix(".duckdb.tmp")
    if tmp_path.exists():
        tmp_path.unlink()

    parquet_tables = {
        "catalog_perfumes": gold_dir / "catalog_perfumes.parquet",
        "similarity_corpus": gold_dir / "similarity_corpus.parquet",
        "ml_performance_dataset": gold_dir / "ml_performance_dataset.parquet",
        "dupe_eval_ground_truth": gold_dir / "dupe_eval_ground_truth.parquet",
        "dupe_curated_ground_truth": gold_dir / "dupe_curated_ground_truth.parquet",
        "notes_catalog": gold_dir / "notes_catalog.parquet",
        "note_molecules": gold_dir / "note_molecules.parquet",
        "houses_metadata": gold_dir / "houses_metadata.parquet",
    }

    logger.info("Building DuckDB Gold warehouse at %s ...", duckdb_path)
    con = duckdb.connect(str(tmp_path))
    try:
        con.execute("CREATE SCHEMA IF NOT EXISTS gold;")

        table_counts: dict[str, int] = {}
        for table_name, parquet_path in parquet_tables.items():
            escaped_path = str(parquet_path).replace("'", "''")
            con.execute(
                f"CREATE OR REPLACE TABLE gold.{table_name} AS "
                f"SELECT * FROM read_parquet('{escaped_path}');"
            )
            count = int(con.execute(f"SELECT COUNT(*) FROM gold.{table_name};").fetchone()[0])
            table_counts[table_name] = count

        # Indexes for fast lookups by catalog-api and ML services
        con.execute(
            "CREATE UNIQUE INDEX idx_catalog_perfume_id ON gold.catalog_perfumes(perfume_id);"
        )
        con.execute(
            "CREATE INDEX idx_catalog_brand_norm ON gold.catalog_perfumes(brand_normalized);"
        )
        con.execute(
            "CREATE INDEX idx_catalog_family ON gold.catalog_perfumes(olfactory_family);"
        )
        con.execute(
            "CREATE INDEX idx_catalog_oriental ON gold.catalog_perfumes(is_oriental_house);"
        )
        con.execute(
            "CREATE INDEX idx_catalog_price_100ml ON gold.catalog_perfumes(price_per_100ml_eur);"
        )
        con.execute(
            "CREATE UNIQUE INDEX idx_notes_slug ON gold.notes_catalog(note_slug);"
        )
        con.execute(
            "CREATE INDEX idx_notes_canonical_id ON gold.notes_catalog(canonical_id);"
        )
        con.execute(
            "CREATE UNIQUE INDEX idx_note_molecules_cid ON gold.note_molecules(canonical_id);"
        )
        con.execute(
            "CREATE UNIQUE INDEX idx_houses_metadata_brand ON gold.houses_metadata(brand_normalized);"
        )

        # Analytical views
        con.execute(
            """
            CREATE OR REPLACE VIEW gold.v_oriental_houses_summary AS
            SELECT
                brand,
                brand_normalized,
                COUNT(*) AS perfume_count,
                ROUND(AVG(CASE WHEN rating_votes >= 5 THEN rating_score END), 3) AS avg_rating,
                ROUND(AVG(CASE WHEN longevity_votes >= 10 THEN longevity_score END), 3) AS avg_longevity,
                ROUND(AVG(CASE WHEN sillage_votes >= 10 THEN sillage_score END), 3) AS avg_sillage,
                ROUND(AVG(CASE WHEN price_confidence IN ('high', 'medium') THEN price_per_100ml_eur END), 2) AS avg_price_100ml_eur,
                SUM(popularity_magnitude) AS total_popularity
            FROM gold.catalog_perfumes
            WHERE is_oriental_house = TRUE
            GROUP BY brand, brand_normalized
            ORDER BY perfume_count DESC;
            """
        )

        con.execute(
            """
            CREATE OR REPLACE VIEW gold.v_family_season_profile AS
            SELECT
                olfactory_family,
                COUNT(*) AS valid_perfume_count,
                ROUND(AVG(season_winter_pct) * 100, 1) AS winter_pct,
                ROUND(AVG(season_spring_pct) * 100, 1) AS spring_pct,
                ROUND(AVG(season_summer_pct) * 100, 1) AS summer_pct,
                ROUND(AVG(season_autumn_pct) * 100, 1) AS autumn_pct,
                ROUND(AVG(day_pct) * 100, 1) AS day_pct,
                ROUND(AVG(night_pct) * 100, 1) AS night_pct,
                ROUND(AVG(CASE WHEN is_valid_longevity_target THEN longevity_score END), 3) AS avg_longevity,
                ROUND(AVG(CASE WHEN is_valid_sillage_target THEN sillage_score END), 3) AS avg_sillage
            FROM gold.ml_performance_dataset
            WHERE is_valid_season_target = TRUE AND is_valid_daypart_target = TRUE
            GROUP BY olfactory_family
            ORDER BY valid_perfume_count DESC;
            """
        )

        con.execute(
            """
            CREATE OR REPLACE VIEW gold.v_top_community_dupes AS
            SELECT
                reference_perfume_id,
                reference_brand,
                reference_name,
                reference_family,
                dupe_perfume_id,
                dupe_brand,
                dupe_name,
                dupe_family,
                up_votes,
                down_votes,
                net_votes,
                approval_ratio
            FROM gold.dupe_eval_ground_truth
            ORDER BY net_votes DESC, approval_ratio DESC;
            """
        )

        con.execute(
            """
            CREATE OR REPLACE VIEW gold.v_best_value_dupes AS
            SELECT
                c.pair_id,
                c.reference_perfume_id,
                c.reference_brand,
                c.reference_name,
                c.dupe_perfume_id,
                c.dupe_brand,
                c.dupe_name,
                c.match_grade,
                c.relevance_score,
                r.price_per_100ml_eur AS reference_price_100ml_eur,
                d.price_per_100ml_eur AS dupe_price_100ml_eur,
                ROUND(r.price_per_100ml_eur / NULLIF(d.price_per_100ml_eur, 0), 2) AS price_ratio,
                ROUND(r.price_per_100ml_eur - d.price_per_100ml_eur, 2) AS estimated_savings_100ml_eur,
                ROUND((1.0 - d.price_per_100ml_eur / NULLIF(r.price_per_100ml_eur, 0)) * 100, 1) AS savings_pct
            FROM gold.dupe_curated_ground_truth c
            JOIN gold.catalog_perfumes r ON c.reference_perfume_id = r.perfume_id
            JOIN gold.catalog_perfumes d ON c.dupe_perfume_id = d.perfume_id
            WHERE r.price_per_100ml_eur IS NOT NULL
              AND d.price_per_100ml_eur IS NOT NULL
              AND r.price_per_100ml_eur > d.price_per_100ml_eur
            ORDER BY estimated_savings_100ml_eur DESC;
            """
        )

        con.execute("CHECKPOINT;")
    finally:
        con.close()

    tmp_path.replace(duckdb_path)
    size_mb = round(duckdb_path.stat().st_size / 1e6, 2)
    logger.info(
        "Wrote DuckDB Gold warehouse -> %s (%.2f MB, %d tables, 4 views)",
        duckdb_path,
        size_mb,
        len(table_counts),
    )
    return {
        "path": duckdb_path.name,
        "size_mb": size_mb,
        "schema": "gold",
        "tables": table_counts,
        "views": [
            "v_oriental_houses_summary",
            "v_family_season_profile",
            "v_top_community_dupes",
            "v_best_value_dupes",
        ],
    }


def run_gold(
    silver_dir: Path = SILVER_DATA_DIR,
    gold_dir: Path = GOLD_DATA_DIR,
    duckdb_path: Path = DUCKDB_PATH,
    taxonomy_path: Path = NOTES_TAXONOMY_PATH,
) -> dict[str, object]:
    """Build all Gold Parquet data products, DuckDB warehouse, and quality report."""
    silver_path = silver_dir / "perfumes_cleaned.parquet"
    if not silver_path.exists():
        raise FileNotFoundError(f"Silver perfumes parquet not found: {silver_path}")

    logger.info("Loading Silver perfumes from %s ...", silver_path)
    silver_df = pd.read_parquet(silver_path)
    gold_dir.mkdir(parents=True, exist_ok=True)

    # 1. Catalog Perfumes
    catalog_df = (
        silver_df[CATALOG_COLUMNS]
        .sort_values("popularity_magnitude", ascending=False)
        .reset_index(drop=True)
    )
    catalog_path = gold_dir / "catalog_perfumes.parquet"
    catalog_df.to_parquet(catalog_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Gold catalog_perfumes: %d rows -> %s (%.2f MB)",
        len(catalog_df),
        catalog_path,
        catalog_path.stat().st_size / 1e6,
    )

    # 2. Similarity Corpus
    similarity_df = (
        silver_df.loc[silver_df["has_olfactory_features"], SIMILARITY_COLUMNS]
        .reset_index(drop=True)
    )
    similarity_path = gold_dir / "similarity_corpus.parquet"
    similarity_df.to_parquet(similarity_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Gold similarity_corpus: %d rows (%d oriental candidates) -> %s (%.2f MB)",
        len(similarity_df),
        int(similarity_df["is_oriental_house"].sum()),
        similarity_path,
        similarity_path.stat().st_size / 1e6,
    )

    # 3. ML Performance Dataset
    ml_mask = silver_df["has_olfactory_features"] & (
        silver_df["is_valid_longevity_target"]
        | silver_df["is_valid_sillage_target"]
        | silver_df["is_valid_season_target"]
    )
    ml_df = silver_df.loc[ml_mask, ML_PERFORMANCE_COLUMNS].reset_index(drop=True)
    ml_path = gold_dir / "ml_performance_dataset.parquet"
    ml_df.to_parquet(ml_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Gold ml_performance_dataset: %d rows -> %s (%.2f MB)",
        len(ml_df),
        ml_path,
        ml_path.stat().st_size / 1e6,
    )

    # 4. Community Dupe Evaluation Ground Truth
    gt_df = build_dupe_ground_truth(silver_dir)
    gt_path = gold_dir / "dupe_eval_ground_truth.parquet"
    gt_df.to_parquet(gt_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Gold dupe_eval_ground_truth: %d validated pairs (%d unique refs, %d unique dupes) -> %s",
        len(gt_df),
        gt_df["reference_perfume_id"].nunique() if len(gt_df) else 0,
        gt_df["dupe_perfume_id"].nunique() if len(gt_df) else 0,
        gt_path,
    )

    # 5. Brick 3: Curated Oriental Dupe Ground Truth
    curated_gt_df = build_curated_dupe_ground_truth(silver_dir)
    curated_gt_path = gold_dir / "dupe_curated_ground_truth.parquet"
    curated_gt_df.to_parquet(curated_gt_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Gold dupe_curated_ground_truth: %d curated pairs (%d unique refs, %d unique dupes) -> %s",
        len(curated_gt_df),
        curated_gt_df["reference_perfume_id"].nunique() if len(curated_gt_df) else 0,
        curated_gt_df["dupe_perfume_id"].nunique() if len(curated_gt_df) else 0,
        curated_gt_path,
    )

    # 6. Brick 3 & 4: Enriched Notes Catalog + PubChem Note Molecules + Scento Houses Metadata
    notes_df = build_notes_catalog(silver_df, taxonomy_path=taxonomy_path)
    notes_path = gold_dir / "notes_catalog.parquet"
    notes_df.to_parquet(notes_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Gold notes_catalog: %d unique notes (%d mapped to canonical taxonomy, %d with Scento origin) -> %s",
        len(notes_df),
        int(notes_df["is_taxonomy_mapped"].sum()),
        int((notes_df["material_origin"] != "unknown").sum()),
        notes_path,
    )

    molecules_df = build_note_molecules_table(taxonomy_path=taxonomy_path)
    molecules_path = gold_dir / "note_molecules.parquet"
    molecules_df.to_parquet(molecules_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Gold note_molecules (PubChem PUG-REST): %d canonical aroma molecules -> %s",
        len(molecules_df),
        molecules_path,
    )

    houses_df = build_houses_metadata_table()
    houses_path = gold_dir / "houses_metadata.parquet"
    houses_df.to_parquet(houses_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Gold houses_metadata (Scento CC BY 4.0): %d fragrance houses -> %s",
        len(houses_df),
        houses_path,
    )

    # 7. Materialize DuckDB Gold Warehouse
    duckdb_info = build_gold_duckdb_warehouse(gold_dir=gold_dir, duckdb_path=duckdb_path)

    # 8. Automated Quality Report
    lon_valid = ml_df.loc[ml_df["is_valid_longevity_target"], "longevity_score"]
    sil_valid = ml_df.loc[ml_df["is_valid_sillage_target"], "sillage_score"]
    priced_valid = catalog_df.loc[catalog_df["price_per_100ml_eur"].notna(), "price_per_100ml_eur"]

    report = {
        "layer": "gold",
        "built_at_utc": datetime.now(timezone.utc).isoformat(),
        "duckdb_warehouse": duckdb_info,
        "tables": {
            "catalog_perfumes": {
                "rows": int(len(catalog_df)),
                "size_mb": round(catalog_path.stat().st_size / 1e6, 2),
                "oriental_house_count": int(catalog_df["is_oriental_house"].sum()),
                "unique_brands": int(catalog_df["brand_normalized"].nunique()),
                "source_lineage_distribution": {
                    str(k): int(v) for k, v in catalog_df["source_lineage"].value_counts().items()
                },
                "priced_perfumes_count": int(len(priced_valid)),
                "price_confidence_distribution": {
                    str(k): int(v) for k, v in catalog_df["price_confidence"].value_counts().items()
                },
                "olfactory_family_distribution": {
                    fam: int((catalog_df["olfactory_family"] == fam).sum())
                    for fam in OLFACTORY_FAMILIES
                },
            },
            "similarity_corpus": {
                "rows": int(len(similarity_df)),
                "size_mb": round(similarity_path.stat().st_size / 1e6, 2),
                "oriental_candidates": int(similarity_df["is_oriental_house"].sum()),
                "tiered_pyramid_pct": round(float(similarity_df["has_tiered_notes"].mean() * 100), 2),
                "community_voted_notes_pct": round(float(similarity_df["notes_voted"].mean() * 100), 2),
            },
            "ml_performance_dataset": {
                "rows": int(len(ml_df)),
                "size_mb": round(ml_path.stat().st_size / 1e6, 2),
                "valid_longevity_rows": int(ml_df["is_valid_longevity_target"].sum()),
                "valid_sillage_rows": int(ml_df["is_valid_sillage_target"].sum()),
                "valid_season_rows": int(ml_df["is_valid_season_target"].sum()),
                "longevity_stats": {
                    "min": round(float(lon_valid.min()), 4) if len(lon_valid) else None,
                    "mean": round(float(lon_valid.mean()), 4) if len(lon_valid) else None,
                    "median": round(float(lon_valid.median()), 4) if len(lon_valid) else None,
                    "max": round(float(lon_valid.max()), 4) if len(lon_valid) else None,
                },
                "sillage_stats": {
                    "min": round(float(sil_valid.min()), 4) if len(sil_valid) else None,
                    "mean": round(float(sil_valid.mean()), 4) if len(sil_valid) else None,
                    "median": round(float(sil_valid.median()), 4) if len(sil_valid) else None,
                    "max": round(float(sil_valid.max()), 4) if len(sil_valid) else None,
                },
            },
            "dupe_eval_ground_truth": {
                "rows": int(len(gt_df)),
                "unique_references": int(gt_df["reference_perfume_id"].nunique()) if len(gt_df) else 0,
                "unique_oriental_dupes": int(gt_df["dupe_perfume_id"].nunique()) if len(gt_df) else 0,
            },
            "dupe_curated_ground_truth": {
                "rows": int(len(curated_gt_df)),
                "unique_references": int(curated_gt_df["reference_perfume_id"].nunique()) if len(curated_gt_df) else 0,
                "unique_oriental_dupes": int(curated_gt_df["dupe_perfume_id"].nunique()) if len(curated_gt_df) else 0,
                "grade_distribution": {
                    str(k): int(v) for k, v in curated_gt_df["match_grade"].value_counts().items()
                }
                if len(curated_gt_df)
                else {},
            },
            "notes_catalog": {
                "unique_notes": int(len(notes_df)),
                "taxonomy_mapped_notes": int(notes_df["is_taxonomy_mapped"].sum()),
                "scento_enriched_notes": int((notes_df["material_origin"] != "unknown").sum()),
                "unique_canonical_concepts": int(notes_df["canonical_id"].nunique()),
                "top_10_notes": notes_df["note_name"].head(10).tolist(),
            },
            "note_molecules": {
                "rows": int(len(molecules_df)),
                "source": "PubChem PUG-REST (NIH)",
            },
            "houses_metadata": {
                "rows": int(len(houses_df)),
                "source": "Scento (CC BY 4.0)",
            },
        },
        "quality_assertions": {
            "unique_perfume_ids": bool(catalog_df["perfume_id"].is_unique),
            "all_families_valid": bool(
                set(catalog_df["olfactory_family"].unique()).issubset(set(OLFACTORY_FAMILIES))
            ),
            "no_forbidden_image_columns": not any(
                col in catalog_df.columns for col in ("picture", "thumbnail", "image_url")
            ),
            "longevity_in_bounds_1_5": bool(
                (lon_valid >= 1.0).all() and (lon_valid <= 5.0).all()
            )
            if len(lon_valid)
            else True,
            "sillage_in_bounds_1_4": bool(
                (sil_valid >= 1.0).all() and (sil_valid <= 4.0).all()
            )
            if len(sil_valid)
            else True,
            "price_bounds_valid": bool(
                (priced_valid >= 10.0).all() and (priced_valid <= 900.0).all()
            )
            if len(priced_valid)
            else True,
            "canonical_notes_populated": bool(
                (similarity_df["canonical_note_ids"].map(len) > 0).mean() > 0.90
            ),
            "curated_ground_truth_resolved": bool(len(curated_gt_df) >= 100),
            "duckdb_warehouse_ready": bool(
                duckdb_path.exists()
                and duckdb_info["tables"]["catalog_perfumes"] == len(catalog_df)
                and duckdb_info["tables"]["dupe_curated_ground_truth"] == len(curated_gt_df)
            ),
        },
    }

    report_path = gold_dir / "quality_report.json"
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    logger.info("Gold layer complete. Quality report -> %s", report_path)
    return report


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build Gold data products from Silver tables.")
    parser.add_argument("--silver-dir", type=Path, default=SILVER_DATA_DIR)
    parser.add_argument("--gold-dir", type=Path, default=GOLD_DATA_DIR)
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    run_gold(silver_dir=args.silver_dir, gold_dir=args.gold_dir)
