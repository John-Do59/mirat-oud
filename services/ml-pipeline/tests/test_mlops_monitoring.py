"""Unit & integration tests for MLOps Data Contracts, Drift Detection (PSI/KS), and MLflow Registry."""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pytest

PIPELINE_ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = PIPELINE_ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from data_contracts import DEFAULT_DUCKDB_PATH, evaluate_data_contracts
from detect_drift import (
    apply_synthetic_drift,
    build_reference_profile,
    compute_psi,
    evaluate_drift,
    load_monitoring_dataframe,
)
from track_mlflow import DEFAULT_MODELS_DIR, sync_all_to_mlflow


def test_gold_data_contracts_pass_zero_errors() -> None:
    report = evaluate_data_contracts(DEFAULT_DUCKDB_PATH)
    assert report.status == "PASS"
    assert report.failed_errors == 0
    assert report.total_checks >= 18
    check_ids = {c.check_id for c in report.checks}
    assert "compliance_no_pii_or_scraped_images" in check_ids
    assert "integrity_curated_ground_truth_fk" in check_ids


def test_psi_mathematical_properties() -> None:
    p = np.array([0.2, 0.3, 0.3, 0.2])
    assert compute_psi(p, p) == 0.0

    shifted = np.array([0.7, 0.15, 0.10, 0.05])
    psi_val = compute_psi(p, shifted)
    assert psi_val > 0.25


def test_drift_detector_stable_baseline_and_synthetic_shift() -> None:
    df = load_monitoring_dataframe(DEFAULT_DUCKDB_PATH)
    ref = build_reference_profile(df, source_path="test_gold")

    # 1. Baseline vs itself must be OK with zero retrain recommendation
    stable_report = evaluate_drift(ref, df, simulated_drift=False)
    assert stable_report.global_status == "OK"
    assert stable_report.retrain_recommended is False
    assert stable_report.max_psi < 0.05

    # 2. Synthetic drifted batch (surge of recent Oriental Extraits) must trigger DRIFT_DETECTED
    drifted_df = apply_synthetic_drift(df)
    drift_report = evaluate_drift(ref, drifted_df, simulated_drift=True)
    assert drift_report.global_status == "DRIFT_DETECTED"
    assert drift_report.retrain_recommended is True
    assert drift_report.max_psi >= 0.25
    assert "year" in drift_report.drifted_features
    assert "concentration_type" in drift_report.drifted_features
    assert "olfactory_family" in drift_report.drifted_features
    assert "longevity_score" in drift_report.drifted_features


def test_mlflow_tracking_and_champion_registry(tmp_path: Path) -> None:
    from mlflow.tracking import MlflowClient

    db_uri = f"sqlite:///{(tmp_path / 'test_mlflow.db').resolve()}"
    summary_file = tmp_path / "mlflow_summary.json"

    summary = sync_all_to_mlflow(
        models_dir=DEFAULT_MODELS_DIR,
        tracking_uri=db_uri,
        summary_path=summary_file,
    )
    assert summary_file.exists()
    assert summary["experiments"]["similarity_v3"]["runs_logged"] >= 10
    assert summary["experiments"]["reranker_v4"]["runs_logged"] >= 5
    assert summary["experiments"]["performance_v3"]["runs_logged"] >= 12

    client = MlflowClient(tracking_uri=db_uri)
    expected_champions = [
        "mirat_oud_dupe_reranker",
        "mirat_oud_longevity_catboost",
        "mirat_oud_sillage_catboost",
        "mirat_oud_seasonality_catboost",
    ]
    for model_name in expected_champions:
        mv = client.get_model_version_by_alias(model_name, "champion")
        assert str(mv.version) == "1"
        assert mv.name == model_name
