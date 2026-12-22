"""Unit tests for Brick 2 (price_matcher) and Brick 3 (notes_taxonomy & curated ground truth)."""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import pytest

SCRIPTS_DIR = Path(__file__).resolve().parent.parent / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from config import CURATED_DUPES_PATH, FX_RATES_PATH, NOTES_TAXONOMY_PATH  # noqa: E402
from price_matcher import (  # noqa: E402
    clean_ecommerce_listings,
    extract_volume_ml,
    match_prices_to_perfumes,
    normalize_brand_key,
)
from taxonomy import load_taxonomy  # noqa: E402


class TestCanonicalNotesTaxonomy:
    def test_vanilla_variants_collapse_to_vanilla(self) -> None:
        tax = load_taxonomy(NOTES_TAXONOMY_PATH)
        for raw in ("Vanilla", "Vanille", "Bourbon Vanilla", "Madagascar Vanilla", "Tahitian Vanilla"):
            res = tax.resolve(raw)
            assert res.canonical_id == "vanilla"
            assert res.label_fr == "Vanille"
            assert res.asset_path == "/ingredients/vanilla.webp"
            assert res.is_mapped is True

    def test_rose_exclude_guards_prevent_false_collisions(self) -> None:
        tax = load_taxonomy(NOTES_TAXONOMY_PATH)
        assert tax.resolve("Damask Rose").canonical_id == "rose"
        assert tax.resolve("Taif Rose").canonical_id == "rose"
        assert tax.resolve("Tuberose").canonical_id == "white_florals"
        assert tax.resolve("Rosemary").canonical_id == "aromatic_herbs"
        assert tax.resolve("Palisander Rosewood").canonical_id == "woody_notes"
        assert tax.resolve("Vanilla Orchid").canonical_id != "vanilla"

    def test_oud_and_amber_disambiguation(self) -> None:
        tax = load_taxonomy(NOTES_TAXONOMY_PATH)
        assert tax.resolve("Agarwood (Oud)").canonical_id == "oud"
        assert tax.resolve("Cambodian Oud").canonical_id == "oud"
        assert tax.resolve("Cloudberry").canonical_id != "oud"
        assert tax.resolve("Ambroxan").canonical_id == "ambergris"
        assert tax.resolve("White Amber").canonical_id == "amber"
        assert tax.resolve("Amberwood").canonical_id == "amberwood"

    def test_canonicalize_dict_aggregates_by_max_weight(self) -> None:
        tax = load_taxonomy(NOTES_TAXONOMY_PATH)
        collapsed = tax.canonicalize_dict(
            {"Madagascar Vanilla": 85.0, "Bourbon Vanilla": 60.0, "Calabrian Bergamot": 90.0}
        )
        assert collapsed == {"vanilla": 85.0, "bergamot": 90.0}


class TestEcommercePriceMatcherGuardrails:
    def test_extract_volume_ml_handles_ml_and_oz_and_rejects_decants(self) -> None:
        assert extract_volume_ml("Dior Sauvage EDP 100ml Spray") == 100.0
        assert extract_volume_ml("Lattafa Khamrah 3.4 fl oz New Sealed") == 100.0
        assert extract_volume_ml("Creed Aventus 1.7 oz Spray") == 50.0
        # Decants / samples (< 25 ml) must be rejected
        assert extract_volume_ml("Creed Aventus 5ml Decant Vial") is None
        assert extract_volume_ml("Dior Sauvage 10 ml Travel Spray") is None
        assert extract_volume_ml("Perfume Without Volume") is None

    def test_clean_listings_rejects_counterfeits_unbranded_and_sets(self) -> None:
        raw = pd.DataFrame(
            [
                # Valid listing
                {
                    "brand": "Lattafa",
                    "title": "Lattafa Khamrah Eau de Parfum 3.4 oz 100ml New Sealed",
                    "type": "Eau de Parfum",
                    "price": 34.00,
                    "priceWithCurrency": "US $34.00",
                },
                # Blocked counterfeit brand + obfuscation
                {
                    "brand": "AS SHOW",
                    "title": "A-v-entus Eau de Parfum 3.3 oz 100ML Col-ogne",
                    "type": "Eau de Parfum",
                    "price": 109.99,
                    "priceWithCurrency": "US $109.99",
                },
                # Blocked unbranded
                {
                    "brand": "Unbranded",
                    "title": "Sauvage EDP 100ml",
                    "type": "Eau de Parfum",
                    "price": 50.0,
                    "priceWithCurrency": "US $50.00",
                },
                # Blocked sample / decant
                {
                    "brand": "Creed",
                    "title": "Creed Aventus 100ml Gift Set with Lotion",
                    "type": "Gift Set",
                    "price": 280.0,
                    "priceWithCurrency": "US $280.00",
                },
                # Blocked unrealistically cheap listing (< 8 EUR)
                {
                    "brand": "Dior",
                    "title": "Dior Sauvage 100ml EDP",
                    "type": "Eau de Parfum",
                    "price": 3.50,
                    "priceWithCurrency": "US $3.50",
                },
            ]
        )
        import json
        usd_rate = float(json.loads(FX_RATES_PATH.read_text(encoding="utf-8"))["rates_to_eur"]["USD"])
        cleaned = clean_ecommerce_listings(raw, fx_rates_path=FX_RATES_PATH)
        assert len(cleaned) == 1
        assert cleaned.iloc[0]["brand_key"] == "lattafa"
        assert cleaned.iloc[0]["volume_ml"] == 100.0
        assert cleaned.iloc[0]["price_per_100ml_eur"] == pytest.approx(34.0 * usd_rate, rel=1e-2)

    def test_conservative_matching_never_fabricates_unmatched_prices(self) -> None:
        perfumes = pd.DataFrame(
            [
                {
                    "perfume_id": "75805",
                    "brand": "Lattafa Perfumes",
                    "name": "Khamrah",
                    "concentration_type": "edp",
                    "popularity_magnitude": 9000,
                },
                {
                    "perfume_id": "999999",
                    "brand": "Rare Niche House",
                    "name": "Phantom Oud Elixir",
                    "concentration_type": "extrait",
                    "popularity_magnitude": 100,
                },
            ]
        )
        listings = pd.DataFrame(
            [
                {
                    "brand": "Lattafa",
                    "title": "Lattafa Khamrah 3.4 oz 100ml EDP Spray New In Box",
                    "type": "Eau de Parfum",
                    "price": 35.0,
                    "priceWithCurrency": "US $35.00",
                },
                {
                    "brand": "Lattafa",
                    "title": "Khamrah by Lattafa Perfumes 100 ml Eau de Parfum",
                    "type": "Eau de Parfum",
                    "price": 37.0,
                    "priceWithCurrency": "US $37.00",
                },
            ]
        )
        matched = match_prices_to_perfumes(perfumes, listings, fx_rates_path=FX_RATES_PATH)
        assert list(matched["perfume_id"]) == ["75805"]
        assert matched.iloc[0]["price_confidence"] == "high"
        assert matched.iloc[0]["price_sample_count"] == 2
        assert normalize_brand_key("Christian Dior") == "dior"
        assert normalize_brand_key("Lattafa Perfumes") == "lattafa"


class TestCuratedGroundTruthSchema:
    def test_curated_ground_truth_csv_is_valid_and_rich(self) -> None:
        assert CURATED_DUPES_PATH.exists()
        df = pd.read_csv(CURATED_DUPES_PATH)
        assert len(df) >= 150
        expected_cols = {
            "pair_id",
            "reference_perfume_id",
            "reference_brand",
            "reference_name",
            "dupe_perfume_id",
            "dupe_brand",
            "dupe_name",
            "match_grade",
            "relevance_score",
        }
        assert expected_cols.issubset(set(df.columns))
        assert df["pair_id"].is_unique
        assert set(df["match_grade"].unique()).issubset({"exact_clone", "close_twist", "inspired_by"})
        assert set(df["relevance_score"].unique()).issubset({1, 2, 3})
