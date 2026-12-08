"""End-to-end ML training orchestrator: Oriental Dupe Similarity + CatBoost/SHAP Performance."""

from __future__ import annotations

import argparse
import logging
import time

from train_performance import train_and_export_performance
from train_similarity import train_and_export_similarity

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.run_ml_training")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Train all Mir'at Oud ML models from Gold Medallion tables."
    )
    parser.add_argument(
        "--iterations",
        type=int,
        default=1200,
        help="Max boosting iterations for CatBoost models (default: 1200).",
    )
    args = parser.parse_args()

    t0 = time.perf_counter()
    logger.info("=== [1/2] ORIENTAL DUPE SIMILARITY ENGINE ===")
    sim_report = train_and_export_similarity()

    logger.info("=== [2/2] CATBOOST + SHAP PERFORMANCE PREDICTOR ===")
    perf_report = train_and_export_performance(iterations=args.iterations)

    elapsed = time.perf_counter() - t0
    logger.info(
        "All ML models trained in %.2fs | Dupe NDCG@10=%.4f | Longevity R2=%.4f | Sillage R2=%.4f | Season Top1=%.4f",
        elapsed,
        sim_report["winning_metrics"].get("ndcg_at_10", 0.0),
        perf_report["models"]["longevity"]["test_r2"],
        perf_report["models"]["sillage"]["test_r2"],
        perf_report["models"]["seasonality"]["dominant_season_top1_accuracy"],
    )


if __name__ == "__main__":
    main()
