"""End-to-end MLOps training & governance orchestrator for Mir'at Oud (v4).

Runs the full 6-step reproducible ML lifecycle from Gold Medallion tables:
  [1/6] Gold Data Contracts gate (`data_contracts.py`) — fails fast on contract violation
  [2/6] Stage-1 Oriental Dupe Similarity Engine v3 (`train_similarity.py`)
  [3/6] CatBoost + Exact TreeSHAP Performance Predictors v3 (`train_performance.py`)
  [4/6] Stage-2 Zero-Leakage Learning-to-Rank Re-ranker v4 (`train_reranker.py`)
  [5/6] Freeze PSI/KS Data Drift Reference Baseline (`detect_drift.py`)
  [6/6] Sync Experiments & `@champion` Model Registry to MLflow (`track_mlflow.py`)
"""

from __future__ import annotations

import argparse
import logging
import time

from data_contracts import DEFAULT_DUCKDB_PATH, DEFAULT_REPORT_PATH, evaluate_data_contracts
from detect_drift import (
    DEFAULT_REF_PATH,
    DEFAULT_REPORT_PATH as DEFAULT_DRIFT_REPORT_PATH,
    build_reference_profile,
    evaluate_drift,
    load_monitoring_dataframe,
)
from track_mlflow import sync_all_to_mlflow
from train_layering_affinity import train_and_export_layering_affinity
from train_performance import train_and_export_performance
from train_reranker import train_and_benchmark_reranker
from train_similarity import train_and_export_similarity

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.run_ml_training")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Run full Mir'at Oud v4 ML training, contracts, drift baseline & MLflow sync."
    )
    parser.add_argument(
        "--iterations",
        type=int,
        default=1200,
        help="Max boosting iterations for CatBoost performance models (default: 1200).",
    )
    parser.add_argument(
        "--top-m",
        type=int,
        default=60,
        help="Stage-1 candidate pool size for Stage-2 LTR re-ranking (default: 60).",
    )
    parser.add_argument(
        "--skip-mlflow",
        action="store_true",
        help="Skip MLflow experiment & champion registry sync.",
    )
    args = parser.parse_args()

    t0 = time.perf_counter()

    logger.info("=== [1/6] GOLD DATA CONTRACTS QUALITY GATE ===")
    contract_report = evaluate_data_contracts(DEFAULT_DUCKDB_PATH)
    DEFAULT_REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    DEFAULT_REPORT_PATH.write_text(contract_report.model_dump_json(indent=2), encoding="utf-8")
    if contract_report.status != "PASS":
        raise RuntimeError(
            f"Gold Data Contracts failed ({contract_report.failed_errors} errors). Aborting training."
        )

    logger.info("=== [2/6] STAGE-1 ORIENTAL DUPE SIMILARITY ENGINE (v3) ===")
    sim_report = train_and_export_similarity()

    logger.info("=== [3/6] CATBOOST + TREE-SHAP PERFORMANCE PREDICTOR (v3) ===")
    perf_report = train_and_export_performance(iterations=args.iterations)

    logger.info("=== [4/6] STAGE-2 ZERO-LEAKAGE LTR RE-RANKER (v4) ===")
    rerank_report = train_and_benchmark_reranker(top_m=args.top_m)

    logger.info("=== [4B/6] UNSUPERVISED LAYERING AFFINITY MODEL (NPMI v1) ===")
    layering_report = train_and_export_layering_affinity()
    logger.info(
        "Layering NPMI v1 ready on %d perfumes (%d concepts, %d accords).",
        layering_report["corpus_size"],
        layering_report["canonical_concepts_count"],
        layering_report["accord_vocab_count"],
    )

    logger.info("=== [5/6] FREEZE DATA DRIFT REFERENCE BASELINE (PSI + KS) ===")
    mon_df = load_monitoring_dataframe(DEFAULT_DUCKDB_PATH)
    ref_profile = build_reference_profile(mon_df, source_path=str(DEFAULT_DUCKDB_PATH))
    DEFAULT_REF_PATH.parent.mkdir(parents=True, exist_ok=True)
    DEFAULT_REF_PATH.write_text(ref_profile.model_dump_json(indent=2), encoding="utf-8")
    drift_report = evaluate_drift(ref_profile, mon_df, simulated_drift=False)
    DEFAULT_DRIFT_REPORT_PATH.write_text(drift_report.model_dump_json(indent=2), encoding="utf-8")

    if not args.skip_mlflow:
        logger.info("=== [6/6] MLFLOW EXPERIMENT TRACKING & @CHAMPION REGISTRY ===")
        sync_all_to_mlflow()
    else:
        logger.info("=== [6/6] MLFLOW SYNC SKIPPED (--skip-mlflow) ===")

    elapsed = time.perf_counter() - t0
    logger.info(
        "Full v4 MLOps pipeline completed in %.2fs | Stage-1 Curated NDCG@10=%.4f | "
        "Stage-2 Zero-Touch P@1=%.4f / NDCG@10=%.4f | Longevity R2=%.4f | Sillage R2=%.4f",
        elapsed,
        sim_report["winning_curated_metrics"].get("ndcg_at_10", 0.0),
        rerank_report["champion"]["external_curated_zero_touch_metrics"]["precision_at_1"],
        rerank_report["champion"]["external_curated_zero_touch_metrics"]["ndcg_at_10"],
        perf_report["models"]["longevity"]["test_r2"],
        perf_report["models"]["sillage"]["test_r2"],
    )


if __name__ == "__main__":
    main()
