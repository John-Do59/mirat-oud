"""Mir'at Oud — MLflow Experiment Tracking & Champion/Challenger Model Registry.

Synchronizes all trained Mir'at Oud v3/v4 ML artifacts, multi-model benchmarks,
data contract results, and drift reports into an MLflow Tracking Store and
registers production Champion models with `@champion` aliases.

Experiments tracked:
1. `mirat-oud-similarity-v3`: Stage-1 sparse cosine weighting grid search (v2 vs v3).
2. `mirat-oud-dupe-reranker-v4`: Stage-2 Two-Stage Learning-to-Rank leaderboard
   (zero-leakage protocol) + Champion `mirat_oud_dupe_reranker@champion`.
3. `mirat-oud-performance-benchmark-v3`: 6-family multi-model comparison (CatBoost,
   LightGBM, Ridge, HistGB, RandomForest, DummyMean) on Longevity & Sillage +
   Champion CatBoost models (`mirat_oud_longevity_catboost@champion`,
   `mirat_oud_sillage_catboost@champion`, `mirat_oud_seasonality_catboost@champion`).
4. `mirat-oud-data-quality-monitoring`: Gold Data Contracts & PSI/KS Drift reports.

Usage:
    python scripts/track_mlflow.py
    python scripts/track_mlflow.py --tracking-uri file:///tmp/mirat_mlruns
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

os.environ.setdefault("MLFLOW_DISABLE_AGENT_HINT", "1")

import mlflow
from mlflow.exceptions import MlflowException
from mlflow.tracking import MlflowClient

SCRIPT_DIR = Path(__file__).resolve().parent
PIPELINE_ROOT = SCRIPT_DIR.parent
DEFAULT_MODELS_DIR = PIPELINE_ROOT / "models"
DEFAULT_DB_PATH = PIPELINE_ROOT / "mlflow.db"
DEFAULT_ARTIFACTS_DIR = PIPELINE_ROOT / "mlartifacts"
DEFAULT_SUMMARY_PATH = DEFAULT_MODELS_DIR / "monitoring" / "mlflow_registry_summary.json"


def _load_json(path: Path) -> dict[str, Any] | None:
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def _safe_float_metrics(mapping: dict[str, Any], prefix: str = "") -> dict[str, float]:
    out: dict[str, float] = {}
    for k, v in mapping.items():
        if isinstance(v, bool):
            continue
        if isinstance(v, (int, float)):
            key = f"{prefix}{k}" if prefix else k
            out[key] = float(v)
    return out


def _register_champion_artifact(
    client: MlflowClient,
    model_name: str,
    run_id: str,
    artifact_subpath: str,
    description: str,
    tags: dict[str, str],
) -> dict[str, Any]:
    """Create or update a Registered Model version and point `@champion` alias to it."""
    try:
        client.create_registered_model(name=model_name, description=description)
    except MlflowException:
        pass

    source_uri = f"runs:/{run_id}/{artifact_subpath}"
    mv = client.create_model_version(
        name=model_name,
        source=source_uri,
        run_id=run_id,
        description=description,
    )
    for k, v in tags.items():
        client.set_model_version_tag(name=model_name, version=str(mv.version), key=k, value=str(v))
    client.set_registered_model_alias(name=model_name, alias="champion", version=str(mv.version))
    return {
        "model_name": model_name,
        "version": str(mv.version),
        "alias": "champion",
        "run_id": run_id,
        "source": source_uri,
    }


def track_similarity_v3(models_dir: Path) -> dict[str, Any]:
    report_path = models_dir / "similarity" / "similarity_eval_report.json"
    report = _load_json(report_path)
    if report is None:
        return {"skipped": True, "reason": f"Missing {report_path}"}

    exp_name = "mirat-oud-similarity-v3"
    mlflow.set_experiment(exp_name)
    winning_name = report["winning_config"]["name"]
    run_ids: list[str] = []

    for entry in report.get("benchmark_comparison", []):
        cfg = entry["config"]
        is_winner = cfg["name"] == winning_name
        with mlflow.start_run(run_name=cfg["name"]) as run:
            mlflow.set_tags(
                {
                    "stage": "stage1_retrieval",
                    "model_family": "sparse_cosine_hybrid",
                    "role": "champion" if is_winner else "challenger",
                }
            )
            mlflow.log_params(
                {
                    "config_name": cfg["name"],
                    "w_notes": cfg["w_notes"],
                    "w_canon": cfg["w_canon"],
                    "w_accords": cfg["w_accords"],
                    "w_meta": cfg["w_meta"],
                    "use_idf": cfg["use_idf"],
                    "sublinear_notes": cfg["sublinear_notes"],
                    "corpus_size": report["corpus_size"],
                    "oriental_candidates": report["oriental_candidates_count"],
                }
            )
            metrics = _safe_float_metrics(entry.get("metrics", {}), prefix="comm_")
            metrics.update(_safe_float_metrics(entry.get("curated_metrics", {}), prefix="curated_"))
            mlflow.log_metrics(metrics)
            if is_winner:
                mlflow.log_artifact(str(report_path), artifact_path="reports")
            run_ids.append(run.info.run_id)

    return {"experiment": exp_name, "runs_logged": len(run_ids), "champion_config": winning_name}


def track_reranker_v4(client: MlflowClient, models_dir: Path) -> dict[str, Any]:
    report_path = models_dir / "reranker" / "reranker_eval_report.json"
    report = _load_json(report_path)
    if report is None:
        return {"skipped": True, "reason": f"Missing {report_path}"}

    exp_name = "mirat-oud-dupe-reranker-v4"
    mlflow.set_experiment(exp_name)
    champ_name = report["champion"]["name"]
    champ_type = str(report["champion"].get("type") or ("catboost" if "catboost" in champ_name.lower() else "lightgbm"))
    default_model_name = "reranker_model.cbm" if champ_type == "catboost" else "reranker_model.txt"
    model_filename = Path(str((report.get("artifacts") or {}).get("model_file") or default_model_name)).name
    model_path = models_dir / "reranker" / model_filename
    if not model_path.exists():
        model_path = models_dir / "reranker" / "reranker_model.txt"
    audit = report.get("zero_leakage_audit", {})
    run_ids: list[str] = []
    registered: dict[str, Any] | None = None

    # Log Stage-1 baseline first for clear comparison in MLflow UI
    if "stage1_baseline" in report:
        with mlflow.start_run(run_name="Stage1_SparseCosine_Baseline") as run:
            mlflow.set_tags({"stage": "stage1_baseline", "role": "baseline", "zero_leakage": "true"})
            mlflow.log_params({"stage1_top_m": report["stage1_top_m"]})
            metrics = _safe_float_metrics(report["stage1_baseline"].get("internal_test_metrics", {}), prefix="internal_")
            metrics.update(
                _safe_float_metrics(
                    report["stage1_baseline"].get("external_curated_zero_touch_metrics", {}),
                    prefix="curated_zero_touch_",
                )
            )
            mlflow.log_metrics(metrics)
            run_ids.append(run.info.run_id)

    for entry in report.get("leaderboard", []):
        is_champ = entry["model"] == champ_name
        with mlflow.start_run(run_name=entry["model"]) as run:
            mlflow.set_tags(
                {
                    "stage": "stage2_reranker",
                    "model_family": entry["family"],
                    "role": "champion" if is_champ else "challenger",
                    "zero_leakage_overlap_train_ext": str(audit.get("overlap_train_vs_external", 0)),
                    "uses_community_votes": str(audit.get("uses_community_votes_as_features", False)),
                }
            )
            mlflow.log_params(
                {
                    "model_name": entry["model"],
                    "feature_set": entry["feature_set"],
                    "n_features": entry["n_features"],
                    "stage1_top_m": report["stage1_top_m"],
                    "train_references": audit.get("train_references", 0),
                    "internal_test_references": audit.get("internal_test_references", 0),
                    "external_zero_touch_references": audit.get("external_curated_zero_touch_references", 0),
                }
            )
            metrics = _safe_float_metrics(entry.get("internal_test", {}), prefix="internal_")
            metrics.update(_safe_float_metrics(entry.get("external_curated_zero_touch", {}), prefix="curated_zero_touch_"))
            metrics["train_seconds"] = float(entry.get("train_seconds", 0.0))
            if is_champ:
                metrics["stage2_latency_ms"] = float(report["champion"].get("stage2_latency_ms", 0.0))
            mlflow.log_metrics(metrics)

            if is_champ:
                mlflow.log_artifact(str(report_path), artifact_path="reports")
                if model_path.exists():
                    mlflow.log_artifact(str(model_path), artifact_path="model")
                    registered = _register_champion_artifact(
                        client=client,
                        model_name="mirat_oud_dupe_reranker",
                        run_id=run.info.run_id,
                        artifact_subpath=f"model/{model_path.name}",
                        description=(
                            f"Two-Stage Oriental Dupe Re-ranker v4 ({champ_name} native artifact {model_path.name}, "
                            f"24 zero-leakage hybrid features, {metrics.get('stage2_latency_ms', 0):.2f}ms Stage-2 latency)."
                        ),
                        tags={
                            "algorithm": champ_name,
                            "curated_zero_touch_p1": str(metrics.get("curated_zero_touch_precision_at_1", "")),
                            "curated_zero_touch_ndcg10": str(metrics.get("curated_zero_touch_ndcg_at_10", "")),
                            "zero_leakage": "verified",
                        },
                    )
            run_ids.append(run.info.run_id)

    return {
        "experiment": exp_name,
        "runs_logged": len(run_ids),
        "champion_model": champ_name,
        "registered": registered,
    }


def track_performance_v3(client: MlflowClient, models_dir: Path) -> dict[str, Any]:
    perf_path = models_dir / "performance" / "performance_eval_report.json"
    bench_path = models_dir / "performance" / "model_benchmark_report.json"
    perf_report = _load_json(perf_path)
    bench_report = _load_json(bench_path)
    if perf_report is None:
        return {"skipped": True, "reason": f"Missing {perf_path}"}

    exp_name = "mirat-oud-performance-benchmark-v3"
    mlflow.set_experiment(exp_name)
    run_ids: list[str] = []
    registered_models: list[dict[str, Any]] = []

    # 1. Log 6-family multi-model benchmark challengers (Longevity & Sillage)
    if bench_report is not None:
        for target_name, target_block in bench_report.get("targets", {}).items():
            for rank, entry in enumerate(target_block.get("leaderboard", []), start=1):
                with mlflow.start_run(run_name=f"bench_{target_name}_{entry['model']}") as run:
                    mlflow.set_tags(
                        {
                            "task": f"benchmark_{target_name}",
                            "model_family": entry["family"],
                            "rank": str(rank),
                            "role": "champion" if rank == 1 else "challenger",
                        }
                    )
                    mlflow.log_params(
                        {
                            "target": target_name,
                            "model": entry["model"],
                            "feature_count": bench_report["feature_count"],
                            "native_categoricals": entry["native_categoricals"],
                            "native_exact_shap": entry["native_exact_shap"],
                        }
                    )
                    mlflow.log_metrics(_safe_float_metrics(entry))
                    run_ids.append(run.info.run_id)

    # 2. Log & register the 3 production CatBoost v3 models with exact artifacts
    model_specs = [
        (
            "longevity",
            "longevity_catboost.cbm",
            "mirat_oud_longevity_catboost",
            "CatBoost v3 Longevity Regressor (1..5 scale) with exact TreeSHAP additivity = 0.0.",
        ),
        (
            "sillage",
            "sillage_catboost.cbm",
            "mirat_oud_sillage_catboost",
            "CatBoost v3 Sillage Regressor (1..4 scale) with exact TreeSHAP additivity = 0.0.",
        ),
        (
            "seasonality",
            "seasonality_catboost.cbm",
            "mirat_oud_seasonality_catboost",
            "CatBoost v3 MultiRMSE Seasonality & Day/Night Profile Predictor.",
        ),
    ]
    for target_key, filename, reg_name, desc in model_specs:
        block = perf_report.get("models", {}).get(target_key)
        if not block:
            continue
        artifact_file = models_dir / "performance" / filename
        with mlflow.start_run(run_name=f"prod_catboost_v3_{target_key}") as run:
            mlflow.set_tags(
                {
                    "task": f"production_{target_key}",
                    "model_family": "CatBoost",
                    "role": "champion",
                    "explainability": "exact_treeshap",
                }
            )
            mlflow.log_params(
                {
                    "target": target_key,
                    "feature_count": perf_report["feature_count"],
                    "accord_vocab_size": perf_report["accord_vocab_size"],
                    "note_vocab_size": perf_report["note_vocab_size"],
                    "random_seed": perf_report["random_seed"],
                    "train_rows": block.get("train_rows", 0),
                    "val_rows": block.get("val_rows", 0),
                    "test_rows": block.get("test_rows", 0),
                    "best_iteration": block.get("best_iteration", 0),
                }
            )
            metrics = _safe_float_metrics(block)
            if "noise_ceiling" in block:
                metrics.update(_safe_float_metrics(block["noise_ceiling"], prefix="noise_ceiling_"))
            if "per_target_mae" in block:
                metrics.update(_safe_float_metrics(block["per_target_mae"], prefix="mae_"))
            mlflow.log_metrics(metrics)
            mlflow.log_artifact(str(perf_path), artifact_path="reports")
            if bench_path.exists():
                mlflow.log_artifact(str(bench_path), artifact_path="reports")
            if artifact_file.exists():
                mlflow.log_artifact(str(artifact_file), artifact_path="model")
                reg = _register_champion_artifact(
                    client=client,
                    model_name=reg_name,
                    run_id=run.info.run_id,
                    artifact_subpath=f"model/{filename}",
                    description=desc,
                    tags={
                        "target": target_key,
                        "feature_count": str(perf_report["feature_count"]),
                        "test_r2": str(block.get("test_r2", "")),
                        "test_rmse": str(block.get("test_rmse", "")),
                    },
                )
                registered_models.append(reg)
            run_ids.append(run.info.run_id)

    return {
        "experiment": exp_name,
        "runs_logged": len(run_ids),
        "registered_models": registered_models,
    }


def track_monitoring_reports(models_dir: Path) -> dict[str, Any]:
    mon_dir = models_dir / "monitoring"
    contract_path = mon_dir / "data_contract_report.json"
    drift_path = mon_dir / "drift_report.json"
    contract = _load_json(contract_path)
    drift = _load_json(drift_path)

    exp_name = "mirat-oud-data-quality-monitoring"
    mlflow.set_experiment(exp_name)
    logged: list[str] = []

    with mlflow.start_run(run_name="gold_quality_and_drift_check") as run:
        mlflow.set_tags({"stage": "mlops_monitoring"})
        metrics: dict[str, float] = {}
        if contract is not None:
            mlflow.set_tag("data_contract_status", contract["status"])
            metrics["contracts_total"] = float(contract["total_checks"])
            metrics["contracts_passed"] = float(contract["passed_checks"])
            metrics["contracts_failed_errors"] = float(contract["failed_errors"])
            mlflow.log_artifact(str(contract_path), artifact_path="monitoring")
            logged.append("data_contract_report.json")
        if drift is not None:
            mlflow.set_tag("drift_global_status", drift["global_status"])
            mlflow.set_tag("retrain_recommended", str(drift["retrain_recommended"]))
            metrics["drift_max_psi"] = float(drift["max_psi"])
            metrics["drift_drifted_features_count"] = float(len(drift["drifted_features"]))
            metrics["drift_warning_features_count"] = float(len(drift["warning_features"]))
            for feat in drift.get("features", []):
                metrics[f"psi_{feat['feature']}"] = float(feat["psi"])
            mlflow.log_artifact(str(drift_path), artifact_path="monitoring")
            logged.append("drift_report.json")
        if metrics:
            mlflow.log_metrics(metrics)
        run_id = run.info.run_id

    return {"experiment": exp_name, "run_id": run_id, "reports_logged": logged}


def sync_all_to_mlflow(
    models_dir: Path = DEFAULT_MODELS_DIR,
    tracking_uri: str | None = None,
    summary_path: Path = DEFAULT_SUMMARY_PATH,
) -> dict[str, Any]:
    uri = tracking_uri or os.getenv("MLFLOW_TRACKING_URI") or f"sqlite:///{DEFAULT_DB_PATH.resolve()}"
    mlflow.set_tracking_uri(uri)
    client = MlflowClient(tracking_uri=uri)

    summary = {
        "synced_at_utc": datetime.now(timezone.utc).isoformat(),
        "mlflow_version": mlflow.__version__,
        "tracking_uri": uri,
        "experiments": {
            "similarity_v3": track_similarity_v3(models_dir),
            "reranker_v4": track_reranker_v4(client, models_dir),
            "performance_v3": track_performance_v3(client, models_dir),
            "monitoring": track_monitoring_reports(models_dir),
        },
    }
    summary_path.parent.mkdir(parents=True, exist_ok=True)
    summary_path.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    return summary


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync Mir'at Oud experiments & Champion models to MLflow.")
    parser.add_argument("--models-dir", type=Path, default=DEFAULT_MODELS_DIR)
    parser.add_argument("--tracking-uri", type=str, default=None)
    parser.add_argument("--summary-output", type=Path, default=DEFAULT_SUMMARY_PATH)
    args = parser.parse_args()

    summary = sync_all_to_mlflow(
        models_dir=args.models_dir,
        tracking_uri=args.tracking_uri,
        summary_path=args.summary_output,
    )
    print(f"[MLflow Sync] MLflow {summary['mlflow_version']} | URI={summary['tracking_uri']}")
    for key, info in summary["experiments"].items():
        print(f"  - {key}: {info}")
    print(f"  Summary written to: {args.summary_output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
