"""End-to-end Medallion orchestrator: (Optional Multi-Source Raw Ingest) -> Bronze -> Silver -> Gold."""

from __future__ import annotations

import argparse
import logging
import os
import time

from build_bronze import run_bronze
from build_gold import run_gold
from build_silver import run_silver
from ingest_raw import ingest_raw_dataset
from ingest_sources import ingest_selected_external_sources, ingest_supplementary_sources

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.run_medallion")


def _has_kaggle_credentials() -> bool:
    return bool(
        os.environ.get("KAGGLE_API_TOKEN")
        or (os.environ.get("KAGGLE_USERNAME") and os.environ.get("KAGGLE_KEY"))
        or os.path.exists(os.path.expanduser("~/.kaggle/kaggle.json"))
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Run the full Mir'at Oud Medallion data pipeline (4-Brick Multi-Source Enrichment)."
    )
    parser.add_argument(
        "--ingest",
        action="store_true",
        help="Refresh external sources before running Bronze -> Silver -> Gold.",
    )
    parser.add_argument(
        "--sources",
        choices=["all", "external_apis", "kaggle"],
        default="all",
        help="Which source group to ingest when --ingest is set (default: all).",
    )
    parser.add_argument(
        "--force-ingest",
        action="store_true",
        help="Force re-download from Kaggle when --ingest is set.",
    )
    args = parser.parse_args()

    t0 = time.perf_counter()
    if args.ingest:
        if args.sources in {"all", "kaggle"}:
            if _has_kaggle_credentials():
                logger.info("=== [0a/3] RAW LAYER (Kaggle Ingestion: Primary + Brick 1 & 2) ===")
                ingest_raw_dataset(force_download=args.force_ingest)
                ingest_supplementary_sources(
                    sources=["olga", "ecommerce"],
                    force_download=args.force_ingest,
                    include_external_apis=False,
                )
            else:
                logger.warning(
                    "Kaggle credentials not detected; skipping Kaggle download and reusing local raw snapshots."
                )
        if args.sources in {"all", "external_apis"}:
            logger.info(
                "=== [0b/3] RAW LAYER (Brick 4 Zero-Key REST APIs & Hugging Face Open Data) ==="
            )
            ingest_selected_external_sources(offline_fallback=True, update_reference=True)

    logger.info("=== [1/3] BRONZE LAYER (Typed Parquet Ingestion) ===")
    run_bronze()

    logger.info("=== [2/3] SILVER LAYER (Cleaning, Normalization & Enrichment) ===")
    run_silver()

    logger.info("=== [3/3] GOLD LAYER (Consumer Data Products & Quality Report) ===")
    report = run_gold()

    elapsed = time.perf_counter() - t0
    logger.info(
        "Medallion pipeline finished in %.2fs. All quality assertions passed: %s",
        elapsed,
        all(report["quality_assertions"].values()),
    )


if __name__ == "__main__":
    main()
