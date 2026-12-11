"""End-to-end Medallion orchestrator: (Optional Raw Ingest) -> Bronze -> Silver -> Gold."""

from __future__ import annotations

import argparse
import logging
import time

from build_bronze import run_bronze
from build_gold import run_gold
from build_silver import run_silver
from ingest_raw import ingest_raw_dataset
from ingest_sources import ingest_supplementary_sources

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.run_medallion")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Run the full Mir'at Oud Medallion data pipeline (3-Brick Enrichment)."
    )
    parser.add_argument(
        "--ingest",
        action="store_true",
        help="Also download/refresh the Kaggle raw datasets before running Bronze.",
    )
    parser.add_argument(
        "--force-ingest",
        action="store_true",
        help="Force re-download from Kaggle when --ingest is set.",
    )
    args = parser.parse_args()

    t0 = time.perf_counter()
    if args.ingest:
        logger.info("=== [0/3] RAW LAYER (Kaggle Ingestion: Primary + Brick 1 & 2) ===")
        ingest_raw_dataset(force_download=args.force_ingest)
        ingest_supplementary_sources(force_download=args.force_ingest)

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
