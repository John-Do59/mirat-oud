"""Unit and data-quality tests for the Mir'at Oud Medallion data pipeline."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
import pytest

SCRIPTS_DIR = Path(__file__).resolve().parent.parent / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from build_silver import (  # noqa: E402
    classify_olfactory_family,
    compute_weighted_histogram_average,
    normalize_text,
    parse_weighted_pipe_field,
    slugify,
)
from config import DUCKDB_PATH, GOLD_DATA_DIR, OLFACTORY_FAMILIES  # noqa: E402


class TestParsingAndNormalization:
    def test_normalize_text_strips_accents_and_whitespace(self) -> None:
        assert normalize_text("  L'Eau   d'Issey  Été  ") == "l'eau d'issey ete"
        assert normalize_text(None) == ""
        assert normalize_text(float("nan")) == ""

    def test_slugify_generates_clean_asset_slugs(self) -> None:
        assert slugify("Pink Pepper") == "pink-pepper"
        assert slugify("Agarwood (Oud)") == "agarwood-oud"
        assert slugify("Ylang-Ylang") == "ylang-ylang"

    def test_parse_weighted_pipe_field_handles_colons_and_zeroes(self) -> None:
        parsed = parse_weighted_pipe_field("Bergamot:100|Agarwood (Oud):85|Amber:0")
        assert parsed == {"Bergamot": 100.0, "Agarwood (Oud)": 85.0, "Amber": 0.0}
        assert parse_weighted_pipe_field("") == {}
        assert parse_weighted_pipe_field(None) == {}

    def test_classify_olfactory_family_maps_to_five_supabase_families(self) -> None:
        assert classify_olfactory_family({"oud": 100, "amber": 80}) == "amber_oriental"
        assert classify_olfactory_family({"woody": 100, "warm spicy": 70}) == "woody_spicy"
        assert classify_olfactory_family({"rose": 100, "powdery": 60}) == "floral_powdery"
        assert classify_olfactory_family({"citrus": 100, "aquatic": 55}) == "fresh_citrus"
        assert classify_olfactory_family({"vanilla": 100, "caramel": 75}) == "gourmand"
        assert classify_olfactory_family({}) in OLFACTORY_FAMILIES

    def test_compute_weighted_histogram_average_handles_zero_votes_as_nan(self) -> None:
        df = pd.DataFrame(
            {
                "b1": [0, 0, 10],
                "b2": [0, 0, 0],
                "b3": [0, 10, 0],
                "b4": [0, 0, 0],
                "b5": [0, 0, 10],
            }
        )
        scores, votes = compute_weighted_histogram_average(df, ["b1", "b2", "b3", "b4", "b5"])
        assert np.isnan(scores.iloc[0])
        assert votes.iloc[0] == 0
        assert scores.iloc[1] == pytest.approx(3.0)
        assert votes.iloc[1] == 10
        assert scores.iloc[2] == pytest.approx(3.0)
        assert votes.iloc[2] == 20


@pytest.mark.skipif(
    not (GOLD_DATA_DIR / "catalog_perfumes.parquet").exists(),
    reason="Gold layer Parquet files have not been generated yet.",
)
class TestGoldDataQuality:
    def test_quality_report_assertions_all_pass(self) -> None:
        report = json.loads((GOLD_DATA_DIR / "quality_report.json").read_text(encoding="utf-8"))
        assert all(report["quality_assertions"].values()), (
            f"Quality assertion failed: {report['quality_assertions']}"
        )

    def test_catalog_perfumes_schema_and_ip_compliance(self) -> None:
        df = pd.read_parquet(GOLD_DATA_DIR / "catalog_perfumes.parquet")
        assert len(df) > 100_000
        assert df["perfume_id"].is_unique
        assert set(df["olfactory_family"].unique()).issubset(set(OLFACTORY_FAMILIES))
        # Strict IP rule: never carry copyrighted bottle image URLs
        for forbidden in ("picture", "thumbnail", "image_url", "image"):
            assert forbidden not in df.columns
        assert df["is_oriental_house"].sum() >= 5_000

    def test_ml_performance_targets_in_valid_bounds(self) -> None:
        df = pd.read_parquet(GOLD_DATA_DIR / "ml_performance_dataset.parquet")
        lon = df.loc[df["is_valid_longevity_target"], "longevity_score"]
        sil = df.loc[df["is_valid_sillage_target"], "sillage_score"]
        assert len(lon) >= 50_000
        assert len(sil) >= 50_000
        assert (lon >= 1.0).all() and (lon <= 5.0).all()
        assert (sil >= 1.0).all() and (sil <= 4.0).all()

    def test_dupe_ground_truth_points_only_to_oriental_houses(self) -> None:
        gt = pd.read_parquet(GOLD_DATA_DIR / "dupe_eval_ground_truth.parquet")
        assert len(gt) >= 1_000
        assert (gt["up_votes"] >= 5).all()
        assert (gt["approval_ratio"] >= 0.65).all()
        assert (gt["reference_brand"].str.lower() != gt["dupe_brand"].str.lower()).all()

    def test_notes_catalog_non_empty_and_unique(self) -> None:
        notes = pd.read_parquet(GOLD_DATA_DIR / "notes_catalog.parquet")
        assert len(notes) >= 500
        assert notes["note_name"].is_unique
        assert (notes["perfume_count"] > 0).all()

    def test_duckdb_warehouse_read_only_tables_and_views(self) -> None:
        assert DUCKDB_PATH.exists(), f"Missing DuckDB warehouse: {DUCKDB_PATH}"
        con = duckdb.connect(str(DUCKDB_PATH), read_only=True)
        try:
            catalog_count = con.execute("SELECT COUNT(*) FROM gold.catalog_perfumes").fetchone()[0]
            assert catalog_count > 100_000

            oriental_houses = con.execute(
                "SELECT brand, perfume_count, avg_longevity FROM gold.v_oriental_houses_summary LIMIT 5"
            ).fetchall()
            assert len(oriental_houses) == 5
            assert all(row[1] > 0 for row in oriental_houses)

            family_profile = con.execute(
                "SELECT olfactory_family, winter_pct, summer_pct FROM gold.v_family_season_profile"
            ).fetchall()
            assert len(family_profile) == len(OLFACTORY_FAMILIES)

            # Fast catalog search simulation (as used by catalog-api)
            hits = con.execute(
                """
                SELECT perfume_id, brand, name, olfactory_family
                FROM gold.catalog_perfumes
                WHERE search_text LIKE '%khamrah%'
                ORDER BY popularity_magnitude DESC
                LIMIT 5
                """
            ).fetchall()
            assert len(hits) >= 1
            assert any("lattafa" in row[1].lower() for row in hits)
        finally:
            con.close()
