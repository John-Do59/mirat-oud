"""Step 0b (Multi-Source Raw Layer): Download supplementary Kaggle datasets for the 3-Brick architecture.

Downloads:
  - Brick 1 supplement: `olgagmiufana1/fragrantica-com-fragrance-dataset` -> `data/raw/fragrantica_olga/`
  - Brick 2 e-commerce: `kanchana1990/perfume-e-commerce-dataset-2024`     -> `data/raw/ecommerce_prices/`

Writes an immutable SHA-256 provenance manifest per dataset directory.
"""

from __future__ import annotations

import argparse
import logging
from pathlib import Path

from config import (
    KAGGLE_DATASET_SLUG,
    KAGGLE_ECOMMERCE_SLUG,
    KAGGLE_OLGA_SLUG,
    RAW_DATA_DIR,
    RAW_ECOMMERCE_DIR,
    RAW_OLGA_DIR,
)
from ingest_external_apis import ingest_all_external_sources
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


def ingest_supplementary_sources(
    sources: list[str] | None = None,
    force_download: bool = False,
    include_external_apis: bool = True,
) -> dict[str, Path]:
    """Download the requested Kaggle datasets + Brick 4 external REST APIs / HF Open Data."""
    selected = sources or ["olga", "ecommerce"]
    manifests: dict[str, Path] = {}
    for key in selected:
        if key not in SOURCE_REGISTRY:
            raise ValueError(f"Unknown source '{key}'. Choose from {list(SOURCE_REGISTRY)}.")
        slug, out_dir = SOURCE_REGISTRY[key]
        logger.info("=== Ingesting source '%s' (%s) -> %s ===", key, slug, out_dir)
        manifests[key] = ingest_raw_dataset(
            dataset_slug=slug,
            output_dir=out_dir,
            force_download=force_download,
        )
    if include_external_apis:
        logger.info("=== Ingesting Brick 4 external REST APIs & Hugging Face Open Data ===")
        ingest_all_external_sources(offline_fallback=True, update_reference=True)
    return manifests


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Download supplementary Kaggle datasets for Mir'at Oud 3-Brick pipeline."
    )
    parser.add_argument(
        "--sources",
        nargs="+",
        choices=list(SOURCE_REGISTRY.keys()),
        default=["olga", "ecommerce"],
        help="Which sources to download (default: olga ecommerce).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Force re-download from Kaggle.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    ingest_supplementary_sources(sources=args.sources, force_download=args.force)
