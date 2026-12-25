"""Step 0b (Multi-Source Raw Layer): Download Kaggle datasets & Brick 4 external APIs / Open Data.

Supports all 4 heterogeneous source natures (RNCP37827 C1):
  - Kaggle datasets (`kagglehub`): `primary`, `olga`, `ecommerce`
  - External REST APIs (zero-key): `frankfurter` (ECB FX v2), `pubchem` (NIH PUG-REST)
  - Hugging Face Open Data (CC BY 4.0, zero-key): `hf_10ml` (2026 EUR prices), `hf_scento` (houses & materials)

Writes an immutable SHA-256 provenance manifest per dataset directory.
"""

from __future__ import annotations

import argparse
import json
import logging
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from config import (
    KAGGLE_DATASET_SLUG,
    KAGGLE_ECOMMERCE_SLUG,
    KAGGLE_OLGA_SLUG,
    RAW_DATA_DIR,
    RAW_ECOMMERCE_DIR,
    RAW_OLGA_DIR,
)
from ingest_external_apis import (
    ingest_all_external_sources,
    ingest_frankfurter_fx_rates,
    ingest_hf_10ml_dupe_prices,
    ingest_hf_scento_metadata,
    ingest_pubchem_molecules,
    ingest_pyrfume_goodscents,
)
from ingest_raw import ingest_raw_dataset

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.ingest_sources")

SOURCE_REGISTRY: dict[str, tuple[str, Path]] = {
    "primary": (KAGGLE_DATASET_SLUG, RAW_DATA_DIR),
    "olga": (KAGGLE_OLGA_SLUG, RAW_OLGA_DIR),
    "ecommerce": (KAGGLE_ECOMMERCE_SLUG, RAW_ECOMMERCE_DIR),
}

EXTERNAL_SOURCE_NAMES: tuple[str, ...] = ("frankfurter", "pyrfume", "pubchem", "hf_10ml", "hf_scento")
CLI_SOURCE_CHOICES: tuple[str, ...] = (
    "all",
    "kaggle",
    "external_apis",
    *SOURCE_REGISTRY.keys(),
    *EXTERNAL_SOURCE_NAMES,
)


def ingest_selected_external_sources(
    selected: list[str] | None = None,
    *,
    offline_fallback: bool = True,
    update_reference: bool = True,
) -> dict[str, Any]:
    """Refresh all or a subset of the 4 zero-key Brick 4 external sources."""
    if not selected or set(selected) >= set(EXTERNAL_SOURCE_NAMES):
        return ingest_all_external_sources(
            offline_fallback=offline_fallback,
            update_reference=update_reference,
        )

    results: dict[str, Any] = {}
    if "frankfurter" in selected:
        results["frankfurter_fx"] = ingest_frankfurter_fx_rates(
            offline_fallback=offline_fallback,
            update_reference=update_reference,
        )
    if "pyrfume" in selected:
        sp, bp = ingest_pyrfume_goodscents(offline_fallback=offline_fallback)
        results["pyrfume_goodscents"] = {"stimuli_path": str(sp), "behavior_path": str(bp)}
    if "pubchem" in selected:
        results["pubchem_molecules"] = ingest_pubchem_molecules(
            offline_fallback=offline_fallback,
            update_reference=update_reference,
        )
    if "hf_10ml" in selected:
        results["hf_10ml_prices"] = str(ingest_hf_10ml_dupe_prices(offline_fallback=offline_fallback))
    if "hf_scento" in selected:
        hp, mp = ingest_hf_scento_metadata(offline_fallback=offline_fallback)
        results["hf_scento"] = {"houses_path": str(hp), "materials_path": str(mp)}
    return results


def _expand_source_selection(raw_sources: list[str]) -> tuple[list[str], list[str]]:
    """Expand alias groups (`all`, `kaggle`, `external_apis`) into (kaggle_keys, external_keys)."""
    kaggle_keys: list[str] = []
    external_keys: list[str] = []
    for item in raw_sources:
        if item == "all":
            kaggle_keys.extend(SOURCE_REGISTRY.keys())
            external_keys.extend(EXTERNAL_SOURCE_NAMES)
        elif item == "kaggle":
            kaggle_keys.extend(SOURCE_REGISTRY.keys())
        elif item == "external_apis":
            external_keys.extend(EXTERNAL_SOURCE_NAMES)
        elif item in SOURCE_REGISTRY:
            kaggle_keys.append(item)
        elif item in EXTERNAL_SOURCE_NAMES:
            external_keys.append(item)
        else:
            raise ValueError(f"Unknown source '{item}'. Choose from {CLI_SOURCE_CHOICES}.")
    # Deduplicate preserving order
    return list(dict.fromkeys(kaggle_keys)), list(dict.fromkeys(external_keys))


def _has_kaggle_credentials() -> bool:
    return bool(
        os.environ.get("KAGGLE_API_TOKEN")
        or (os.environ.get("KAGGLE_USERNAME") and os.environ.get("KAGGLE_KEY"))
        or os.path.exists(os.path.expanduser("~/.kaggle/kaggle.json"))
    )


def ingest_supplementary_sources(
    sources: list[str] | None = None,
    force_download: bool = False,
    include_external_apis: bool = True,
    skip_missing_kaggle: bool = False,
) -> dict[str, Path]:
    """Download the requested Kaggle datasets + Brick 4 external REST APIs / HF Open Data.

    Writes a unified multi-source audit manifest at `data/raw/ingestion_audit.json`.
    """
    if sources is None:
        kaggle_keys = ["olga", "ecommerce"]
        external_keys = list(EXTERNAL_SOURCE_NAMES) if include_external_apis else []
    else:
        kaggle_keys, external_keys = _expand_source_selection(sources)
        if include_external_apis and not external_keys and not any(
            s in {"kaggle", *EXTERNAL_SOURCE_NAMES} for s in sources
        ):
            external_keys = list(EXTERNAL_SOURCE_NAMES)

    manifests: dict[str, Path] = {}
    audit_sources: dict[str, Any] = {}

    if kaggle_keys:
        if skip_missing_kaggle and not _has_kaggle_credentials():
            logger.warning(
                "Kaggle credentials unavailable; skipping %s and reusing existing local snapshots.",
                ", ".join(kaggle_keys),
            )
            for key in kaggle_keys:
                audit_sources[f"kaggle_{key}"] = {"nature": "kaggle_dataset", "status": "skipped_no_credentials"}
        else:
            for key in kaggle_keys:
                slug, out_dir = SOURCE_REGISTRY[key]
                logger.info("=== Ingesting Kaggle source '%s' (%s) -> %s ===", key, slug, out_dir)
                manifest_path = ingest_raw_dataset(
                    dataset_slug=slug,
                    output_dir=out_dir,
                    force_download=force_download,
                )
                manifests[key] = manifest_path
                audit_sources[f"kaggle_{key}"] = {
                    "nature": "kaggle_dataset",
                    "slug": slug,
                    "status": "ingested",
                    "manifest_path": str(manifest_path),
                }

    if external_keys:
        logger.info("=== Ingesting Brick 4 external sources: %s ===", ", ".join(external_keys))
        ext_results = ingest_selected_external_sources(
            external_keys,
            offline_fallback=True,
            update_reference=True,
        )
        for ext_key, payload in ext_results.items():
            audit_sources[ext_key] = payload

    audit_path = RAW_DATA_DIR / "ingestion_audit.json"
    audit_path.parent.mkdir(parents=True, exist_ok=True)
    audit_payload = {
        "updated_at_utc": datetime.now(timezone.utc).isoformat(),
        "total_sources_processed": len(audit_sources),
        "sources": audit_sources,
    }
    audit_path.write_text(json.dumps(audit_payload, indent=2, ensure_ascii=False), encoding="utf-8")
    logger.info("Wrote unified multi-source ingestion audit -> %s", audit_path)
    return manifests


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Download Kaggle datasets & Brick 4 external REST APIs / HF Open Data for Mir'at Oud."
    )
    parser.add_argument(
        "--sources",
        nargs="+",
        choices=list(CLI_SOURCE_CHOICES),
        default=["all"],
        help="Sources to refresh: all, kaggle, external_apis, or individual names (default: all).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Force re-download from Kaggle.",
    )
    parser.add_argument(
        "--skip-missing-kaggle",
        action="store_true",
        help="Skip Kaggle downloads instead of failing if Kaggle credentials are absent.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    ingest_supplementary_sources(
        sources=args.sources,
        force_download=args.force,
        include_external_apis=False,
        skip_missing_kaggle=args.skip_missing_kaggle,
    )
