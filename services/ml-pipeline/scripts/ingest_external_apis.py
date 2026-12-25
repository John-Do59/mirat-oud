"""Step 0c (Brick 4 — 2026 Multi-Source Diversification): External REST APIs & Hugging Face Open Data.

Satisfies RNCP37827 C1 (true multi-nature data extraction beyond Kaggle flat files) with
zero API keys, 100% legal licenses, SHA-256 provenance manifests, retry/backoff, and
deterministic offline fallback for CI/CD runners:

  1. Frankfurter API v2 (REST HTTP, Central Bank / ECB rates, MIT open-source):
     https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD,GBP,AED,SAR
  2. PubChem PUG-REST (REST HTTP, NIH/NCBI US Public Domain):
     Batched physicochemical properties (MolecularWeight, XLogP, TPSA, MolecularFormula)
     for the verified representative aroma molecules of all 55 canonical olfactory concepts.
  3. Hugging Face `10ml/perfume-dupe-prices` (Open Data CSV, CC BY 4.0, Oct/Nov 2026):
     267 verified EUR retail Original <-> Dupe pairs covering niche & Oriental houses.
  4. Hugging Face `scento/perfume-database` (Open Data CSV, CC BY 4.0, Nov 2026):
     `houses.csv` (160 houses incl. 16 Arabian/Gulf houses) + `materials.csv` (420 raw materials).
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import logging
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from config import (
    FRANKFURTER_API_URL,
    FX_RATES_PATH,
    HF_10ML_DUPES_URL,
    HF_SCENTO_HOUSES_URL,
    HF_SCENTO_MATERIALS_URL,
    PUBCHEM_MOLECULES_REF_PATH,
    PUBCHEM_PUG_REST_BASE,
    PYRFUME_GOODSCENTS_BEHAVIOR_URL,
    PYRFUME_GOODSCENTS_STIMULI_URL,
    RAW_FX_LIVE_DIR,
    RAW_HF_10ML_DIR,
    RAW_HF_SCENTO_DIR,
    RAW_PUBCHEM_DIR,
    RAW_PYRFUME_DIR,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.ingest_external_apis")

USER_AGENT = "MiratOud-DataPipeline/1.2 (+https://github.com/John-Do59/mirat-oud)"

# Verified official PubChem CIDs mapped 1:1 to all 85 canonical olfactory concepts (v3.0).
CANONICAL_CONCEPT_MOLECULES: dict[str, tuple[int, str]] = {
    "oud": (21675005, "Agarospirol"),
    "amber": (929262, "(+)-Sclareolide"),
    "ambergris": (10857465, "(-)-Ambroxide"),
    "amberwood": (1808124, "Iso E Super"),
    "benzoin": (2345, "Benzyl Benzoate"),
    "labdanum": (12305858, "Ambrein"),
    "incense": (44583885, "Incensole"),
    "myrrh": (13874240, "Furanoeudesma-1,3-diene"),
    "musk": (7160826, "Muscone"),
    "vanilla": (1183, "Vanillin"),
    "tonka_bean": (323, "Coumarin"),
    "lactonic_milk": (12810, "delta-Decalactone"),
    "caramel": (21059, "Ethyl Maltol"),
    "praline": (7567850, "Filbertone"),
    "honey": (999, "Phenylacetic Acid"),
    "cacao_chocolate": (26808, "2,3,5-Trimethylpyrazine"),
    "coffee": (7363, "2-Furfurylthiol"),
    "boozy": (31265, "Ethyl Hexanoate"),
    "sandalwood": (11085337, "Alpha-Santalol"),
    "cedar": (65575, "Cedrol"),
    "vetiver": (167519, "Khusimol"),
    "patchouli": (10955174, "Patchoulol"),
    "guaiac_wood": (227829, "Guaiol"),
    "cashmere_wood": (92292, "Cashmeran"),
    "pine_cypress": (93009, "Bornyl Acetate"),
    "woody_notes": (16220111, "Acetyl Cedrene"),
    "oakmoss": (591773, "Methyl beta-Orcinol Carboxylate"),
    "leather": (74005, "Isobutyl Quinoline"),
    "tobacco": (5366074, "beta-Damascenone"),
    "saffron": (61041, "Safranal"),
    "cinnamon": (637511, "Cinnamaldehyde"),
    "cardamom": (111037, "alpha-Terpinyl Acetate"),
    "nutmeg": (4276, "Myristicin"),
    "pepper": (5281515, "beta-Caryophyllene"),
    "warm_spices": (3314, "Eugenol"),
    "ginger": (92776, "Zingiberene"),
    "bergamot": (8294, "Linalyl Acetate"),
    "lemon": (22311, "Limonene"),
    "orange_mandarin": (6826, "Methyl N-Methylanthranilate"),
    "grapefruit": (1268142, "Nootkatone"),
    "geranium": (637566, "Geraniol"),
    "peony": (6054, "2-Phenylethanol"),
    "rose": (8842, "Citronellol"),
    "jasmine": (102861, "Hedione"),
    "orange_blossom": (8635, "Methyl Anthranilate"),
    "lily_of_the_valley": (64832, "Bourgeonal"),
    "tuberose": (7150, "Methyl Benzoate"),
    "freesia_magnolia": (1549026, "Geranyl Acetate"),
    "gardenia_tiare": (62341, "Styrallyl Acetate"),
    "osmanthus_orchid": (12813, "gamma-Decalactone"),
    "lotus_water_lily": (64805, "Helional"),
    "white_florals": (798, "Indole"),
    "violet": (5282108, "alpha-Ionone"),
    "heliotrope": (8438, "Piperonal"),
    "iris": (5371002, "alpha-Irone"),
    "lavender": (6549, "Linalool"),
    "mint": (16666, "L-Menthol"),
    "sage": (163263, "Sclareol"),
    "rosemary_basil": (2537, "Camphor"),
    "tea": (22310, "Linalool Oxide"),
    "juniper_galbanum": (6654, "alpha-Pinene"),
    "aromatic_herbs": (2758, "Eucalyptol"),
    "aquatic": (120101, "Calone"),
    "peach_apricot": (7714, "gamma-Undecalactone"),
    "apple_pear": (24020, "Ethyl 2-methylbutyrate"),
    "plum": (32052, "beta-Damascone"),
    "fig": (90787, "Stemone"),
    "fruity_orchard": (8908, "Hexyl Acetate"),
    "black_currant": (526195, "4-Methoxy-2-methyl-2-butanethiol"),
    "cherry": (240, "Benzaldehyde"),
    "lychee": (27866, "Rose Oxide"),
    "berries": (21648, "Raspberry Ketone"),
    "coconut": (7710, "gamma-Nonalactone"),
    "pineapple": (31266, "Allyl Hexanoate"),
    "tropical_fruit": (12180, "Methyl Butyrate"),
    "cypriol": (6452086, "(+)-alpha-Cyperone"),
    "green_leaves": (5281167, "cis-3-Hexenol"),
    "spring_florals": (7888, "Hydroxycitronellal"),
    "yellow_florals": (7731, "p-Cresyl Methyl Ether"),
    "solar_notes": (8363, "Benzyl Salicylate"),
    "animalic": (5315941, "Civetone"),
    "earthy_mineral": (29746, "Geosmin"),
    "hay_dried_herbs": (660, "Dihydrocoumarin"),
    "palo_santo_smoky": (460, "Guaiacol"),
    "cannabis_resinous": (31253, "Myrcene"),
}


def _sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()


def _http_get_bytes(
    url: str,
    *,
    timeout: float = 20.0,
    max_retries: int = 3,
    backoff_base: float = 0.8,
) -> bytes:
    """Perform an HTTP GET with retry, exponential backoff, and explicit User-Agent."""
    last_exc: Exception | None = None
    for attempt in range(1, max_retries + 1):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                status = getattr(resp, "status", 200)
                if status != 200:
                    raise urllib.error.HTTPError(url, status, f"Unexpected HTTP {status}", resp.headers, None)
                return resp.read()
        except Exception as exc:  # noqa: BLE001
            last_exc = exc
            if attempt < max_retries:
                sleep_s = backoff_base * (2 ** (attempt - 1))
                logger.warning("GET %s failed (attempt %d/%d): %s — retrying in %.1fs", url, attempt, max_retries, exc, sleep_s)
                time.sleep(sleep_s)
    raise RuntimeError(f"HTTP GET failed after {max_retries} attempts for {url}: {last_exc}") from last_exc


def _write_manifest(output_dir: Path, metadata: dict[str, Any]) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = output_dir / "manifest.json"
    manifest_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")
    return manifest_path


def ingest_frankfurter_fx_rates(
    *,
    api_url: str = FRANKFURTER_API_URL,
    output_dir: Path = RAW_FX_LIVE_DIR,
    reference_path: Path = FX_RATES_PATH,
    update_reference: bool = True,
    offline_fallback: bool = True,
    fetcher: Callable[[str], bytes] = _http_get_bytes,
) -> dict[str, Any]:
    """Fetch live EUR -> USD/GBP/AED/SAR exchange rates from Frankfurter API v2."""
    output_dir.mkdir(parents=True, exist_ok=True)
    out_file = output_dir / "fx_rates_live.json"
    fetched_at = datetime.now(timezone.utc).isoformat()

    try:
        raw_bytes = fetcher(api_url)
        records = json.loads(raw_bytes.decode("utf-8"))
        if not isinstance(records, list) or not records:
            raise ValueError("Frankfurter v2 response must be a non-empty JSON list.")

        rates_from_eur: dict[str, float] = {"EUR": 1.0}
        rates_to_eur: dict[str, float] = {"EUR": 1.0}
        rate_dates: list[str] = []
        for item in records:
            quote = str(item.get("quote", "")).upper().strip()
            rate = float(item.get("rate", 0.0))
            if quote and rate > 0:
                rates_from_eur[quote] = round(rate, 6)
                rates_to_eur[quote] = round(1.0 / rate, 6)
                if item.get("date"):
                    rate_dates.append(str(item["date"]))

        if "USD" not in rates_to_eur or not (0.5 <= rates_to_eur["USD"] <= 1.5):
            raise ValueError(f"Invalid USD->EUR rate computed: {rates_to_eur.get('USD')}")

        latest_date = max(rate_dates) if rate_dates else fetched_at[:10]
        payload = {
            "base": "EUR",
            "updated_at": latest_date,
            "fetched_at_utc": fetched_at,
            "source": "Frankfurter API v2 (Central Banks / ECB reference rates — api.frankfurter.dev)",
            "source_url": api_url,
            "license": "MIT / Public Central Bank Reference Rates",
            "rates_from_eur": rates_from_eur,
            "rates_to_eur": rates_to_eur,
            "notes": "Auto-fetched via Frankfurter REST API v2 with offline fallback to data/reference/fx_rates.json.",
        }
        payload_bytes = json.dumps(payload, indent=2, ensure_ascii=False).encode("utf-8")
        out_file.write_bytes(payload_bytes)
        if update_reference:
            reference_path.parent.mkdir(parents=True, exist_ok=True)
            reference_path.write_bytes(payload_bytes)

        manifest = {
            "source_id": "frankfurter_v2_fx",
            "source_type": "rest_api_http",
            "source_url": api_url,
            "license": "MIT / Public Central Bank Reference Rates",
            "fetched_at_utc": fetched_at,
            "rate_date": latest_date,
            "mode": "live",
            "files": [{"name": out_file.name, "sha256": _sha256_bytes(payload_bytes), "bytes": len(payload_bytes)}],
        }
        _write_manifest(output_dir, manifest)
        logger.info("Ingested Frankfurter v2 live FX rates (%s): %s", latest_date, rates_to_eur)
        return payload
    except Exception as exc:  # noqa: BLE001
        if not offline_fallback or not reference_path.exists():
            raise
        logger.warning("Frankfurter API unavailable (%s); falling back to %s", exc, reference_path)
        fallback_payload = json.loads(reference_path.read_text(encoding="utf-8"))
        out_file.write_text(json.dumps(fallback_payload, indent=2, ensure_ascii=False), encoding="utf-8")
        _write_manifest(
            output_dir,
            {
                "source_id": "frankfurter_v2_fx",
                "source_type": "rest_api_http",
                "source_url": api_url,
                "fetched_at_utc": fetched_at,
                "mode": "offline_fallback",
                "fallback_reason": str(exc),
                "files": [{"name": out_file.name, "sha256": _sha256_file(out_file), "bytes": out_file.stat().st_size}],
            },
        )
        return fallback_payload


def _load_pyrfume_cid_lookup(pyrfume_dir: Path = RAW_PYRFUME_DIR) -> dict[int, dict[str, str]]:
    """Build PubChem CID -> {cas_number, pyrfume_descriptors} from Pyrfume GoodScents CSVs."""
    stimuli_file = pyrfume_dir / "stimuli.csv"
    behavior_file = pyrfume_dir / "behavior.csv"
    if not (stimuli_file.exists() and behavior_file.exists()):
        return {}

    desc_by_stim: dict[str, str] = {}
    with behavior_file.open("r", encoding="utf-8", errors="replace") as fh:
        for row in csv.DictReader(fh):
            stim = str(row.get("Stimulus") or "").strip()
            desc = str(row.get("Descriptors") or "").strip()
            if stim and desc:
                desc_by_stim[stim] = desc

    out: dict[int, dict[str, str]] = {}
    with stimuli_file.open("r", encoding="utf-8", errors="replace") as fh:
        for row in csv.DictReader(fh):
            stim = str(row.get("Stimulus") or "").strip()
            raw_cid = str(row.get("CID") or "").strip()
            if not raw_cid:
                continue
            try:
                cid = int(float(raw_cid))
            except ValueError:
                continue
            desc = desc_by_stim.get(stim, "")
            # Prefer entries with olfactory descriptors
            if cid not in out or (not out[cid]["pyrfume_descriptors"] and desc):
                out[cid] = {"cas_number": stim, "pyrfume_descriptors": desc}
    return out


def ingest_pyrfume_goodscents(
    *,
    stimuli_url: str = PYRFUME_GOODSCENTS_STIMULI_URL,
    behavior_url: str = PYRFUME_GOODSCENTS_BEHAVIOR_URL,
    output_dir: Path = RAW_PYRFUME_DIR,
    offline_fallback: bool = True,
    fetcher: Callable[[str], bytes] = _http_get_bytes,
) -> tuple[Path, Path]:
    """Download Pyrfume Data Archive (GoodScents stimuli.csv & behavior.csv, Nature Sci Data 2024)."""
    output_dir.mkdir(parents=True, exist_ok=True)
    stimuli_file = output_dir / "stimuli.csv"
    behavior_file = output_dir / "behavior.csv"
    fetched_at = datetime.now(timezone.utc).isoformat()

    try:
        stim_bytes = fetcher(stimuli_url)
        beh_bytes = fetcher(behavior_url)

        s_rows = list(csv.DictReader(io.StringIO(stim_bytes.decode("utf-8", errors="replace"))))
        b_rows = list(csv.DictReader(io.StringIO(beh_bytes.decode("utf-8", errors="replace"))))
        if not s_rows or not {"Stimulus", "CID"}.issubset(set(s_rows[0].keys())):
            raise ValueError("Unexpected schema in Pyrfume goodscents/stimuli.csv")
        if not b_rows or not {"Stimulus", "Descriptors"}.issubset(set(b_rows[0].keys())):
            raise ValueError("Unexpected schema in Pyrfume goodscents/behavior.csv")

        stimuli_file.write_bytes(stim_bytes)
        behavior_file.write_bytes(beh_bytes)
        _write_manifest(
            output_dir,
            {
                "source_id": "pyrfume_goodscents",
                "source_type": "open_science_csv",
                "dataset_slug": "pyrfume/pyrfume-data (goodscents)",
                "source_urls": {"stimuli": stimuli_url, "behavior": behavior_url},
                "license": "MIT / Open Science (Nature Scientific Data 2024)",
                "fetched_at_utc": fetched_at,
                "mode": "live",
                "row_counts": {"stimuli": len(s_rows), "behavior": len(b_rows)},
                "files": [
                    {"name": stimuli_file.name, "sha256": _sha256_bytes(stim_bytes), "bytes": len(stim_bytes)},
                    {"name": behavior_file.name, "sha256": _sha256_bytes(beh_bytes), "bytes": len(beh_bytes)},
                ],
            },
        )
        logger.info("Ingested Pyrfume GoodScents: %d stimuli + %d behavior rows -> %s", len(s_rows), len(b_rows), output_dir)
        return stimuli_file, behavior_file
    except Exception as exc:  # noqa: BLE001
        if offline_fallback and stimuli_file.exists() and behavior_file.exists():
            logger.warning("Pyrfume download unavailable (%s); using cached files in %s", exc, output_dir)
            return stimuli_file, behavior_file
        raise


def ingest_pubchem_molecules(
    *,
    concept_molecules: dict[str, tuple[int, str]] = CANONICAL_CONCEPT_MOLECULES,
    pug_base_url: str = PUBCHEM_PUG_REST_BASE,
    output_dir: Path = RAW_PUBCHEM_DIR,
    pyrfume_dir: Path = RAW_PYRFUME_DIR,
    reference_path: Path = PUBCHEM_MOLECULES_REF_PATH,
    update_reference: bool = True,
    offline_fallback: bool = True,
    fetcher: Callable[[str], bytes] = _http_get_bytes,
) -> dict[str, Any]:
    """Fetch batched molecular properties (MW, XLogP, TPSA, InChIKey) from PubChem + Pyrfume CAS/descriptors."""
    output_dir.mkdir(parents=True, exist_ok=True)
    out_file = output_dir / "pubchem_note_molecules.json"
    fetched_at = datetime.now(timezone.utc).isoformat()
    pyrfume_lookup = _load_pyrfume_cid_lookup(pyrfume_dir)

    unique_cids = sorted({cid for cid, _ in concept_molecules.values()})
    cids_csv = ",".join(str(c) for c in unique_cids)
    url = f"{pug_base_url}/{cids_csv}/property/Title,MolecularFormula,MolecularWeight,XLogP,TPSA,InChIKey/JSON"

    try:
        raw_bytes = fetcher(url)
        data = json.loads(raw_bytes.decode("utf-8"))
        props = data.get("PropertyTable", {}).get("Properties", [])
        if not props:
            raise ValueError("Empty PropertyTable returned by PubChem PUG-REST.")

        by_cid: dict[int, dict[str, Any]] = {int(p["CID"]): p for p in props if "CID" in p}
        molecules: list[dict[str, Any]] = []
        pyrfume_matched = 0
        for canonical_id, (cid, mol_name) in concept_molecules.items():
            rec = by_cid.get(cid)
            if not rec:
                raise ValueError(f"Missing CID {cid} ({mol_name}) in PubChem batch response.")
            mw = float(rec["MolecularWeight"])
            if not (50.0 <= mw <= 1000.0):
                raise ValueError(f"Out-of-bounds MolecularWeight={mw} for {canonical_id} (CID {cid}).")
            xlogp = float(rec["XLogP"]) if rec.get("XLogP") is not None else None
            tpsa = float(rec["TPSA"]) if rec.get("TPSA") is not None else None
            pyrf = pyrfume_lookup.get(cid, {})
            if pyrf.get("pyrfume_descriptors"):
                pyrfume_matched += 1
            molecules.append(
                {
                    "canonical_id": canonical_id,
                    "pubchem_cid": cid,
                    "molecule_name": mol_name,
                    "pubchem_title": str(rec.get("Title") or mol_name),
                    "inchikey": str(rec.get("InChIKey") or ""),
                    "cas_number": str(pyrf.get("cas_number") or ""),
                    "pyrfume_descriptors": str(pyrf.get("pyrfume_descriptors") or ""),
                    "molecular_formula": str(rec.get("MolecularFormula") or ""),
                    "molecular_weight": round(mw, 2),
                    "xlogp": round(xlogp, 2) if xlogp is not None else None,
                    "tpsa": round(tpsa, 2) if tpsa is not None else None,
                }
            )

        payload = {
            "schema_version": "2.0",
            "source": "PubChem PUG-REST (NIH / NLM) + Pyrfume Data Archive (GoodScents, Nature Sci Data 2024)",
            "source_url": url,
            "license": "US Public Domain (NIH / NCBI) & MIT (Pyrfume)",
            "fetched_at_utc": fetched_at,
            "molecule_count": len(molecules),
            "pyrfume_enriched_count": pyrfume_matched,
            "molecules": molecules,
        }
        payload_bytes = json.dumps(payload, indent=2, ensure_ascii=False).encode("utf-8")
        out_file.write_bytes(payload_bytes)
        if update_reference:
            reference_path.parent.mkdir(parents=True, exist_ok=True)
            reference_path.write_bytes(payload_bytes)

        _write_manifest(
            output_dir,
            {
                "source_id": "pubchem_pug_rest",
                "source_type": "rest_api_http_scientific",
                "source_url": url,
                "license": "US Public Domain (NIH / NCBI)",
                "fetched_at_utc": fetched_at,
                "mode": "live",
                "molecule_count": len(molecules),
                "files": [{"name": out_file.name, "sha256": _sha256_bytes(payload_bytes), "bytes": len(payload_bytes)}],
            },
        )
        logger.info("Ingested %d verified aroma molecules from PubChem PUG-REST.", len(molecules))
        return payload
    except Exception as exc:  # noqa: BLE001
        if not offline_fallback or not reference_path.exists():
            raise
        logger.warning("PubChem PUG-REST unavailable (%s); falling back to %s", exc, reference_path)
        fallback_payload = json.loads(reference_path.read_text(encoding="utf-8"))
        out_file.write_text(json.dumps(fallback_payload, indent=2, ensure_ascii=False), encoding="utf-8")
        _write_manifest(
            output_dir,
            {
                "source_id": "pubchem_pug_rest",
                "source_type": "rest_api_http_scientific",
                "source_url": url,
                "fetched_at_utc": fetched_at,
                "mode": "offline_fallback",
                "fallback_reason": str(exc),
                "files": [{"name": out_file.name, "sha256": _sha256_file(out_file), "bytes": out_file.stat().st_size}],
            },
        )
        return fallback_payload


def ingest_hf_10ml_dupe_prices(
    *,
    csv_url: str = HF_10ML_DUPES_URL,
    output_dir: Path = RAW_HF_10ML_DIR,
    offline_fallback: bool = True,
    fetcher: Callable[[str], bytes] = _http_get_bytes,
) -> Path:
    """Download 10ml/perfume-dupe-prices (CC BY 4.0, Oct 2026) from Hugging Face Hub."""
    output_dir.mkdir(parents=True, exist_ok=True)
    out_file = output_dir / "dupe_price_gap_2026.csv"
    fetched_at = datetime.now(timezone.utc).isoformat()

    try:
        raw_bytes = fetcher(csv_url)
        rows = list(csv.DictReader(io.StringIO(raw_bytes.decode("utf-8", errors="replace"))))
        required_cols = {"original", "original_house", "original_price_eur", "dupe", "dupe_house", "dupe_price_eur"}
        if not rows or not required_cols.issubset(set(rows[0].keys())):
            raise ValueError(f"Unexpected CSV schema in 10ml/perfume-dupe-prices (rows={len(rows)}).")

        out_file.write_bytes(raw_bytes)
        _write_manifest(
            output_dir,
            {
                "source_id": "hf_10ml_perfume_dupe_prices",
                "source_type": "huggingface_open_data_csv",
                "dataset_slug": "10ml/perfume-dupe-prices",
                "source_url": csv_url,
                "license": "CC BY 4.0",
                "attribution": "10ML (https://huggingface.co/datasets/10ml/perfume-dupe-prices), CC BY 4.0",
                "fetched_at_utc": fetched_at,
                "mode": "live",
                "row_count": len(rows),
                "files": [{"name": out_file.name, "sha256": _sha256_bytes(raw_bytes), "bytes": len(raw_bytes)}],
            },
        )
        logger.info("Ingested 10ml/perfume-dupe-prices: %d verified EUR 2026 rows -> %s", len(rows), out_file)
        return out_file
    except Exception as exc:  # noqa: BLE001
        if offline_fallback and out_file.exists():
            logger.warning("Hugging Face 10ml download unavailable (%s); using cached %s", exc, out_file)
            return out_file
        raise


def ingest_hf_scento_metadata(
    *,
    houses_url: str = HF_SCENTO_HOUSES_URL,
    materials_url: str = HF_SCENTO_MATERIALS_URL,
    output_dir: Path = RAW_HF_SCENTO_DIR,
    offline_fallback: bool = True,
    fetcher: Callable[[str], bytes] = _http_get_bytes,
) -> tuple[Path, Path]:
    """Download scento/perfume-database houses.csv & materials.csv (CC BY 4.0, Nov 2026)."""
    output_dir.mkdir(parents=True, exist_ok=True)
    houses_file = output_dir / "houses.csv"
    materials_file = output_dir / "materials.csv"
    fetched_at = datetime.now(timezone.utc).isoformat()

    try:
        houses_bytes = fetcher(houses_url)
        materials_bytes = fetcher(materials_url)

        h_rows = list(csv.DictReader(io.StringIO(houses_bytes.decode("utf-8", errors="replace"))))
        m_rows = list(csv.DictReader(io.StringIO(materials_bytes.decode("utf-8", errors="replace"))))
        if not h_rows or not {"name", "country", "type"}.issubset(set(h_rows[0].keys())):
            raise ValueError("Unexpected schema in scento/houses.csv")
        if not m_rows or not {"name", "material_family", "origin", "smell"}.issubset(set(m_rows[0].keys())):
            raise ValueError("Unexpected schema in scento/materials.csv")

        houses_file.write_bytes(houses_bytes)
        materials_file.write_bytes(materials_bytes)

        _write_manifest(
            output_dir,
            {
                "source_id": "hf_scento_perfume_database",
                "source_type": "huggingface_open_data_csv",
                "dataset_slug": "scento/perfume-database",
                "source_urls": {"houses": houses_url, "materials": materials_url},
                "license": "CC BY 4.0",
                "attribution": "Scento (https://huggingface.co/datasets/scento/perfume-database), CC BY 4.0",
                "fetched_at_utc": fetched_at,
                "mode": "live",
                "row_counts": {"houses": len(h_rows), "materials": len(m_rows)},
                "files": [
                    {"name": houses_file.name, "sha256": _sha256_bytes(houses_bytes), "bytes": len(houses_bytes)},
                    {"name": materials_file.name, "sha256": _sha256_bytes(materials_bytes), "bytes": len(materials_bytes)},
                ],
            },
        )
        logger.info(
            "Ingested scento/perfume-database: %d houses + %d materials -> %s",
            len(h_rows),
            len(m_rows),
            output_dir,
        )
        return houses_file, materials_file
    except Exception as exc:  # noqa: BLE001
        if offline_fallback and houses_file.exists() and materials_file.exists():
            logger.warning("Hugging Face Scento download unavailable (%s); using cached files in %s", exc, output_dir)
            return houses_file, materials_file
        raise


def ingest_all_external_sources(
    *,
    sources: list[str] | None = None,
    offline_fallback: bool = True,
    update_reference: bool = True,
) -> dict[str, Any]:
    """Run all or selected Brick 4 external REST API & Hugging Face connectors."""
    selected = sources or ["frankfurter", "pyrfume", "pubchem", "hf_10ml", "hf_scento"]
    summary: dict[str, Any] = {}
    for src in selected:
        if src == "frankfurter":
            res = ingest_frankfurter_fx_rates(
                update_reference=update_reference,
                offline_fallback=offline_fallback,
            )
            summary["frankfurter"] = {"updated_at": res.get("updated_at"), "currencies": sorted(res.get("rates_to_eur", {}).keys())}
        elif src == "pyrfume":
            sp, bp = ingest_pyrfume_goodscents(offline_fallback=offline_fallback)
            summary["pyrfume"] = {"stimuli_path": str(sp), "behavior_path": str(bp)}
        elif src == "pubchem":
            res = ingest_pubchem_molecules(
                update_reference=update_reference,
                offline_fallback=offline_fallback,
            )
            summary["pubchem"] = {
                "molecule_count": res.get("molecule_count", 0),
                "pyrfume_enriched_count": res.get("pyrfume_enriched_count", 0),
            }
        elif src == "hf_10ml":
            path = ingest_hf_10ml_dupe_prices(offline_fallback=offline_fallback)
            summary["hf_10ml"] = {"path": str(path)}
        elif src == "hf_scento":
            hp, mp = ingest_hf_scento_metadata(offline_fallback=offline_fallback)
            summary["hf_scento"] = {"houses_path": str(hp), "materials_path": str(mp)}
        else:
            raise ValueError(f"Unknown external source: {src}")
    return summary


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Ingest Brick 4 external REST APIs (Frankfurter, PubChem) & Hugging Face CC BY 4.0 datasets."
    )
    parser.add_argument(
        "--sources",
        nargs="+",
        choices=["frankfurter", "pyrfume", "pubchem", "hf_10ml", "hf_scento"],
        default=["frankfurter", "pyrfume", "pubchem", "hf_10ml", "hf_scento"],
    )
    parser.add_argument("--no-offline-fallback", action="store_true")
    parser.add_argument("--no-update-reference", action="store_true")
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    result = ingest_all_external_sources(
        sources=args.sources,
        offline_fallback=not args.no_offline_fallback,
        update_reference=not args.no_update_reference,
    )
    logger.info("Brick 4 external ingestion summary: %s", json.dumps(result, ensure_ascii=False))
