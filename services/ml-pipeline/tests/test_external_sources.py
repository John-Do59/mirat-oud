"""Offline CI-safe unit tests for Brick 4 external REST APIs, Hugging Face CC BY 4.0 datasets, and 55-concept taxonomy."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd
import pytest

SCRIPTS_DIR = Path(__file__).resolve().parent.parent / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from config import NOTES_TAXONOMY_PATH, PUBCHEM_MOLECULES_REF_PATH  # noqa: E402
from features import (  # noqa: E402
    compute_weighted_physicochemical_props,
    load_pubchem_molecules_map,
)
from ingest_external_apis import (  # noqa: E402
    CANONICAL_CONCEPT_MOLECULES,
    ingest_frankfurter_fx_rates,
    ingest_hf_10ml_dupe_prices,
    ingest_hf_scento_metadata,
    ingest_pubchem_molecules,
    ingest_pyrfume_goodscents,
)
from price_matcher import match_10ml_retail_prices  # noqa: E402
from taxonomy import load_taxonomy  # noqa: E402


class TestFrankfurterRestConnector:
    def test_live_json_parsing_and_manifest(self, tmp_path: Path) -> None:
        mock_response = json.dumps(
            [
                {"date": "2026-12-20", "base": "EUR", "quote": "USD", "rate": 1.071},
                {"date": "2026-12-20", "base": "EUR", "quote": "GBP", "rate": 0.837},
                {"date": "2026-12-20", "base": "EUR", "quote": "AED", "rate": 3.9334},
                {"date": "2026-12-19", "base": "EUR", "quote": "SAR", "rate": 4.0164},
            ]
        ).encode("utf-8")

        ref_path = tmp_path / "fx_rates.json"
        out_dir = tmp_path / "fx_live"
        payload = ingest_frankfurter_fx_rates(
            output_dir=out_dir,
            reference_path=ref_path,
            update_reference=True,
            offline_fallback=False,
            fetcher=lambda _url: mock_response,
        )
        assert payload["updated_at"] == "2026-12-20"
        assert payload["rates_to_eur"]["USD"] == pytest.approx(1.0 / 1.071, rel=1e-4)
        assert payload["rates_to_eur"]["AED"] == pytest.approx(1.0 / 3.9334, rel=1e-4)
        assert payload["rates_to_eur"]["SAR"] == pytest.approx(1.0 / 4.0164, rel=1e-4)
        assert (out_dir / "manifest.json").exists()
        assert ref_path.exists()

    def test_offline_fallback_uses_reference_snapshot(self, tmp_path: Path) -> None:
        ref_path = tmp_path / "fx_rates.json"
        ref_path.write_text(
            json.dumps({"base": "EUR", "updated_at": "2026-12-01", "rates_to_eur": {"EUR": 1.0, "USD": 0.93}}),
            encoding="utf-8",
        )
        out_dir = tmp_path / "fx_live"

        def _failing_fetcher(_url: str) -> bytes:
            raise RuntimeError("Simulated offline network")

        payload = ingest_frankfurter_fx_rates(
            output_dir=out_dir,
            reference_path=ref_path,
            update_reference=False,
            offline_fallback=True,
            fetcher=_failing_fetcher,
        )
        assert payload["rates_to_eur"]["USD"] == 0.93
        manifest = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
        assert manifest["mode"] == "offline_fallback"


class TestPubChemRestConnector:
    def test_batched_pubchem_response_and_physicochemical_bounds(self, tmp_path: Path) -> None:
        subset = {"oud": (21675005, "Agarospirol"), "lemon": (22311, "Limonene")}
        mock_payload = json.dumps(
            {
                "PropertyTable": {
                    "Properties": [
                        {"CID": 21675005, "Title": "Agarospirol", "MolecularFormula": "C15H26O", "MolecularWeight": "222.37", "XLogP": 3.7, "TPSA": 20.2},
                        {"CID": 22311, "Title": "Limonene", "MolecularFormula": "C10H16", "MolecularWeight": "136.23", "XLogP": 3.4, "TPSA": 0.0},
                    ]
                }
            }
        ).encode("utf-8")

        out_dir = tmp_path / "pubchem"
        ref_path = tmp_path / "pubchem_ref.json"
        pyrfume_dir = tmp_path / "pyrfume"
        stim_csv = b"Stimulus,TGSC ID,CID,Concentration %,Solvent\n138-86-3,1001,22311,100.0,\n"
        beh_csv = b"Stimulus,Descriptors\n138-86-3,citrus;lemon;orange;fresh\n"
        sp, bp = ingest_pyrfume_goodscents(
            output_dir=pyrfume_dir,
            offline_fallback=False,
            fetcher=lambda u: stim_csv if "stimuli" in u else beh_csv,
        )
        assert sp.exists() and bp.exists()
        assert (pyrfume_dir / "manifest.json").exists()

        res = ingest_pubchem_molecules(
            concept_molecules=subset,
            output_dir=out_dir,
            pyrfume_dir=pyrfume_dir,
            reference_path=ref_path,
            update_reference=True,
            offline_fallback=False,
            fetcher=lambda _url: mock_payload,
        )
        assert res["molecule_count"] == 2
        assert res["pyrfume_enriched_count"] == 1
        by_id = {m["canonical_id"]: m for m in res["molecules"]}
        assert by_id["oud"]["molecular_weight"] > by_id["lemon"]["molecular_weight"]
        assert by_id["lemon"]["cas_number"] == "138-86-3"
        assert "citrus" in by_id["lemon"]["pyrfume_descriptors"]
        assert (out_dir / "manifest.json").exists()

    def test_committed_pubchem_snapshot_matches_all_85_taxonomy_concepts(self) -> None:
        tax = load_taxonomy(NOTES_TAXONOMY_PATH)
        assert len(tax.by_id) == 85
        assert set(tax.by_id.keys()) == set(CANONICAL_CONCEPT_MOLECULES.keys())
        assert PUBCHEM_MOLECULES_REF_PATH.exists()

        mol_map = load_pubchem_molecules_map(PUBCHEM_MOLECULES_REF_PATH)
        assert set(mol_map.keys()) == set(tax.by_id.keys())

        # Verify Pyrfume enrichment & standardized InChIKeys in committed snapshot
        raw_snap = json.loads(PUBCHEM_MOLECULES_REF_PATH.read_text(encoding="utf-8"))
        mols = raw_snap.get("molecules", [])
        assert len(mols) == 85
        assert all(bool(m.get("inchikey")) for m in mols)
        assert sum(1 for m in mols if m.get("pyrfume_descriptors")) >= 65

        # Weighted physicochemical aggregation: heavy base (oud + sandalwood) > light citrus (lemon + bergamot)
        mw_heavy, xlp_heavy, _ = compute_weighted_physicochemical_props({"oud": 0.5, "sandalwood": 0.5}, mol_map)
        mw_light, _, _ = compute_weighted_physicochemical_props({"lemon": 0.5, "green_leaves": 0.5}, mol_map)
        assert mw_heavy > mw_light + 60.0
        assert xlp_heavy > 3.0


class TestHuggingFaceOpenDataConnectors:
    def test_hf_10ml_ingestion_and_conservative_price_matching(self, tmp_path: Path) -> None:
        sample_csv = (
            "original,original_house,original_price_eur,original_size_ml,original_price_per_ml_eur,"
            "dupe,dupe_house,dupe_price_eur,dupe_size_ml,dupe_price_per_ml_eur,saving_pct\n"
            "Oud Wood,Tom Ford,266.0,50,5.32,Woody Oud,Maison Alhambra,28.0,80,0.35,93.4\n"
            "Nonexistent Elixir,Ghost House,300.0,100,3.00,Ghost Dupe,Ghost House,25.0,100,0.25,91.7\n"
        ).encode("utf-8")

        out_dir = tmp_path / "hf_10ml"
        csv_path = ingest_hf_10ml_dupe_prices(
            output_dir=out_dir,
            offline_fallback=False,
            fetcher=lambda _url: sample_csv,
        )
        assert csv_path.exists()
        manifest = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
        assert manifest["license"] == "CC BY 4.0"
        assert manifest["row_count"] == 2

        catalog = pd.DataFrame(
            [
                {"perfume_id": "101", "brand": "Tom Ford", "name": "Oud Wood", "popularity_magnitude": 5000},
                {"perfume_id": "202", "brand": "Maison Alhambra", "name": "Woody Oud", "popularity_magnitude": 1200},
                {"perfume_id": "303", "brand": "Creed", "name": "Aventus", "popularity_magnitude": 9000},
            ]
        )
        matched = match_10ml_retail_prices(catalog, csv_path=csv_path)
        assert set(matched["perfume_id"]) == {"101", "202"}
        assert "303" not in set(matched["perfume_id"])
        by_pid = matched.set_index("perfume_id")
        assert by_pid.loc["101", "price_per_100ml_eur"] == pytest.approx(532.0)
        assert by_pid.loc["202", "price_per_100ml_eur"] == pytest.approx(35.0)
        assert by_pid.loc["202", "price_confidence"] == "high"

    def test_hf_scento_houses_and_materials_ingestion(self, tmp_path: Path) -> None:
        houses_csv = (
            "id,name,country,founded,type,portrait,perfume_count,url\n"
            "lattafa,Lattafa,United Arab Emirates,1980,arabian,Emirati house.,25,https://scento.com/h/lattafa\n"
        ).encode("utf-8")
        materials_csv = (
            "id,name,aliases,material_family,origin,smell,url\n"
            "oud,Oud,agarwood,Wood,natural,Deep resinous smoky wood.,https://scento.com/n/oud\n"
        ).encode("utf-8")

        def _mock_fetch(url: str) -> bytes:
            return houses_csv if "houses.csv" in url else materials_csv

        out_dir = tmp_path / "hf_scento"
        hp, mp = ingest_hf_scento_metadata(
            output_dir=out_dir,
            offline_fallback=False,
            fetcher=_mock_fetch,
        )
        assert hp.exists() and mp.exists()
        manifest = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
        assert manifest["license"] == "CC BY 4.0"
        assert manifest["row_counts"] == {"houses": 1, "materials": 1}

    def test_new_85_concepts_and_typo_fixes_resolve_correctly(self) -> None:
        tax = load_taxonomy(NOTES_TAXONOMY_PATH)
        # v2 typo fixes & 55-concept checks
        assert tax.resolve("Sandalowood").canonical_id == "sandalwood"
        assert tax.resolve("Vetyver").canonical_id == "vetiver"
        assert tax.resolve("Vanila").canonical_id == "vanilla"
        assert tax.resolve("Myrhh").canonical_id == "myrrh"
        assert tax.resolve("Cypriol").canonical_id == "cypriol"
        assert tax.resolve("Cyclamen").canonical_id == "spring_florals"
        assert tax.resolve("Immortelle").canonical_id == "yellow_florals"
        assert tax.resolve("Solar Notes").canonical_id == "solar_notes"
        assert tax.resolve("Animal notes").canonical_id == "animalic"
        assert tax.resolve("Palo Santo").canonical_id == "palo_santo_smoky"
        assert tax.resolve("Green Leaves").canonical_id == "green_leaves"
        assert tax.resolve("Hay").canonical_id == "hay_dried_herbs"
        assert tax.resolve("Earthy Notes").canonical_id == "earthy_mineral"
        assert tax.resolve("cannabis").canonical_id == "cannabis_resinous"
        # v3 splits (55 -> 85) & real catalog typo fixes
        assert tax.resolve("Cardamon").canonical_id == "cardamom"
        assert tax.resolve("Cinammon").canonical_id == "cinnamon"
        assert tax.resolve("Gaiac Wood").canonical_id == "guaiac_wood"
        assert tax.resolve("Hiacynth").canonical_id == "spring_florals"
        assert tax.resolve("Ambrofix™").canonical_id == "ambergris"
        assert tax.resolve("Tuberose").canonical_id == "tuberose"
        assert tax.resolve("Lily-of-the-Valley").canonical_id == "lily_of_the_valley"
        assert tax.resolve("Black Currant").canonical_id == "black_currant"
        assert tax.resolve("Coconut").canonical_id == "coconut"
        assert tax.resolve("Pineapple").canonical_id == "pineapple"
        assert tax.resolve("Cashmeran").canonical_id == "cashmere_wood"
        assert tax.resolve("Nutmeg").canonical_id == "nutmeg"
        assert tax.resolve("Whipped Cream").canonical_id == "lactonic_milk"
        assert tax.resolve("Dark Chocolate").canonical_id == "cacao_chocolate"
        assert tax.resolve("Pelargonium").canonical_id == "geranium"
        assert tax.resolve("Marshamallow").canonical_id == "caramel"
