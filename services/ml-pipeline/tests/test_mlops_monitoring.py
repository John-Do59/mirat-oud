"""Unit & integration tests for MLOps Data Contracts, Drift Detection (PSI/KS), and MLflow Registry."""

from __future__ import annotations

import sys
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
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


def _make_synthetic_monitoring_df(n: int = 2_000, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    return pd.DataFrame(
        {
            "note_count": rng.integers(3, 18, size=n).astype(float),
            "accord_count": rng.integers(2, 8, size=n).astype(float),
            "year": rng.integers(1995, 2024, size=n).astype(float),
            "longevity_score": np.clip(rng.normal(3.2, 0.5, size=n), 1.0, 5.0),
            "sillage_score": np.clip(rng.normal(2.3, 0.4, size=n), 1.0, 4.0),
            "rating_score": np.clip(rng.normal(3.9, 0.4, size=n), 1.0, 5.0),
            "season_winter_pct": np.clip(rng.beta(2, 3, size=n), 0.0, 1.0),
            "night_pct": np.clip(rng.beta(2, 2, size=n), 0.0, 1.0),
            "olfactory_family": rng.choice(
                ["fresh_citrus", "woody_spicy", "floral_powdery", "gourmand", "amber_oriental"],
                size=n,
                p=[0.30, 0.25, 0.22, 0.12, 0.11],
            ),
            "concentration_type": rng.choice(
                ["unknown", "edp", "edt", "extrait", "oil_attar"],
                size=n,
                p=[0.50, 0.25, 0.15, 0.06, 0.04],
            ),
            "gender": rng.choice(["unisex", "female", "male"], size=n, p=[0.40, 0.35, 0.25]),
            "is_oriental_house": rng.choice([False, True], size=n, p=[0.90, 0.10]),
            "dominant_season": rng.choice(["winter", "spring", "summer", "autumn"], size=n),
            "source_lineage": rng.choice(["ledecanteur", "olgagmiufana1"], size=n, p=[0.85, 0.15]),
        }
    )


def test_psi_mathematical_properties() -> None:
    p = np.array([0.2, 0.3, 0.3, 0.2])
    assert compute_psi(p, p) == 0.0

    shifted = np.array([0.7, 0.15, 0.10, 0.05])
    psi_val = compute_psi(p, shifted)
    assert psi_val > 0.25


def test_drift_detector_on_synthetic_dataframe_ci_safe() -> None:
    """Artifact-free CI test verifying baseline stability and synthetic drift detection."""
    df = _make_synthetic_monitoring_df()
    ref = build_reference_profile(df, source_path="synthetic_ci")

    stable = evaluate_drift(ref, df, simulated_drift=False)
    assert stable.global_status == "OK"
    assert stable.retrain_recommended is False
    assert stable.max_psi < 0.05

    drifted_df = apply_synthetic_drift(df)
    drifted = evaluate_drift(ref, drifted_df, simulated_drift=True)
    assert drifted.global_status == "DRIFT_DETECTED"
    assert drifted.retrain_recommended is True
    assert drifted.max_psi >= 0.25
    assert {"year", "concentration_type", "olfactory_family", "longevity_score"}.issubset(
        set(drifted.drifted_features)
    )


def test_data_contracts_detects_forbidden_pii_or_image_column_ci_safe(tmp_path: Path) -> None:
    """Artifact-free CI test verifying compliance check fails if forbidden image_url column exists."""
    db_path = tmp_path / "bad_gold.duckdb"
    con = duckdb.connect(str(db_path))
    con.execute("CREATE SCHEMA gold;")
    con.execute("CREATE TABLE gold.catalog_perfumes (perfume_id VARCHAR, image_url VARCHAR);")
    con.close()

    report = evaluate_data_contracts(db_path)
    assert report.status == "FAIL"
    comp = next(c for c in report.checks if c.check_id == "compliance_no_pii_or_scraped_images")
    assert comp.passed is False
    assert "gold.catalog_perfumes.image_url" in comp.observed


@pytest.mark.skipif(
    not DEFAULT_DUCKDB_PATH.exists(),
    reason="Full Gold DuckDB warehouse not present on CI runner.",
)
def test_gold_data_contracts_pass_zero_errors() -> None:
    report = evaluate_data_contracts(DEFAULT_DUCKDB_PATH)
    assert report.status == "PASS"
    assert report.failed_errors == 0
    assert report.total_checks >= 18
    check_ids = {c.check_id for c in report.checks}
    assert "compliance_no_pii_or_scraped_images" in check_ids
    assert "integrity_curated_ground_truth_fk" in check_ids


@pytest.mark.skipif(
    not DEFAULT_DUCKDB_PATH.exists(),
    reason="Full Gold DuckDB warehouse not present on CI runner.",
)
def test_drift_detector_stable_baseline_and_synthetic_shift() -> None:
    df = load_monitoring_dataframe(DEFAULT_DUCKDB_PATH)
    ref = build_reference_profile(df, source_path="test_gold")

    stable_report = evaluate_drift(ref, df, simulated_drift=False)
    assert stable_report.global_status == "OK"
    assert stable_report.retrain_recommended is False
    assert stable_report.max_psi < 0.05

    drifted_df = apply_synthetic_drift(df)
    drift_report = evaluate_drift(ref, drifted_df, simulated_drift=True)
    assert drift_report.global_status == "DRIFT_DETECTED"
    assert drift_report.retrain_recommended is True
    assert drift_report.max_psi >= 0.25
    assert "year" in drift_report.drifted_features
    assert "concentration_type" in drift_report.drifted_features
    assert "olfactory_family" in drift_report.drifted_features
    assert "longevity_score" in drift_report.drifted_features


@pytest.mark.skipif(
    not (DEFAULT_MODELS_DIR / "reranker" / "reranker_eval_report.json").exists(),
    reason="Trained ML model artifacts not present on CI runner.",
)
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
