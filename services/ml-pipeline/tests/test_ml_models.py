"""Unit and artifact quality tests for Mir'at Oud ML models (Similarity + CatBoost/SHAP)."""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest
from catboost import CatBoostRegressor, Pool
from scipy import sparse

SCRIPTS_DIR = Path(__file__).resolve().parent.parent / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from config import GOLD_DATA_DIR, MODELS_DIR  # noqa: E402
from features import (  # noqa: E402
    PerformanceFeatureSchema,
    build_performance_feature_frame,
    compute_accord_weights,
    compute_pyramid_note_weights,
)

SIM_DIR = MODELS_DIR / "similarity"
PERF_DIR = MODELS_DIR / "performance"


class TestSharedFeatureEngineering:
    def test_pyramid_weights_respect_base_greater_than_heart_greater_than_top(self) -> None:
        weights, _ = compute_pyramid_note_weights(
            top_notes={"Bergamot": 100.0},
            middle_notes={"Rose": 100.0},
            base_notes={"Agarwood (Oud)": 100.0},
            flat_notes={},
            notes_voted=True,
        )
        assert weights["agarwood-oud"] > weights["rose"] > weights["bergamot"]

    def test_unvoted_perfume_still_gets_positive_pyramid_weights(self) -> None:
        weights, _ = compute_pyramid_note_weights(
            top_notes={"Bergamot": 0.0},
            middle_notes={"Rose": 0.0},
            base_notes={"Amber": 0.0},
            flat_notes={},
            notes_voted=False,
        )
        assert weights["amber"] > weights["rose"] > weights["bergamot"] > 0.0

    def test_note_spelling_variants_canonicalize_to_same_slug(self) -> None:
        w1, _ = compute_pyramid_note_weights({}, {"Ylang-Ylang": 80.0}, {}, {}, notes_voted=True)
        w2, _ = compute_pyramid_note_weights({}, {"Ylang Ylang": 80.0}, {}, {}, notes_voted=True)
        assert w1 == w2
        assert "ylang-ylang" in w1

    def test_accord_weights_normalize_to_unit_interval(self) -> None:
        acc = compute_accord_weights({"Oud": 100.0, "Amber": 50.0, "Sweet": 0.0})
        assert acc["oud"] == pytest.approx(1.0)
        assert acc["amber"] == pytest.approx(0.5)
        assert acc["sweet"] == pytest.approx(0.5)


@pytest.mark.skipif(
    not (SIM_DIR / "similarity_eval_report.json").exists(),
    reason="Similarity model artifacts have not been trained yet.",
)
class TestSimilarityArtifacts:
    def test_similarity_metrics_and_fast_inference_latency(self) -> None:
        report = json.loads((SIM_DIR / "similarity_eval_report.json").read_text(encoding="utf-8"))
        metrics = report["winning_metrics"]
        assert metrics["ndcg_at_10"] >= 0.20
        assert metrics["recall_at_10"] >= 0.25
        assert metrics["hit_rate_at_10"] >= 0.35

        all_mat = sparse.load_npz(SIM_DIR / "all_perfumes_matrix.npz")
        ori_mat = sparse.load_npz(SIM_DIR / "oriental_candidates_matrix.npz")
        meta = joblib.load(SIM_DIR / "similarity_index_meta.joblib")

        # Verify Aventus -> oriental dupe query executes in < 50 ms
        aventus_row = meta["perfume_id_to_row"]["9828"]
        t0 = time.perf_counter()
        sims = (all_mat[aventus_row] @ ori_mat.T).toarray().ravel()
        top5 = np.argsort(sims)[::-1][:5]
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        assert elapsed_ms < 50.0, f"Query took too long: {elapsed_ms:.1f}ms"
        assert sims[top5[0]] > 0.65


@pytest.mark.skipif(
    not (PERF_DIR / "performance_eval_report.json").exists(),
    reason="Performance CatBoost artifacts have not been trained yet.",
)
class TestCatBoostPerformanceArtifacts:
    def test_catboost_metrics_exceed_baselines_and_shap_is_exact(self) -> None:
        report = json.loads((PERF_DIR / "performance_eval_report.json").read_text(encoding="utf-8"))
        lon_m = report["models"]["longevity"]
        sil_m = report["models"]["sillage"]
        sea_m = report["models"]["seasonality"]

        # Must substantially beat mean baseline (v2 targets with concentration + brand_grouped)
        assert lon_m["test_rmse"] < lon_m["baseline_rmse"] * 0.75
        assert sil_m["test_rmse"] < sil_m["baseline_rmse"] * 0.80
        assert lon_m["test_r2"] >= 0.50
        assert sil_m["test_r2"] >= 0.42
        assert sea_m["dominant_season_top1_accuracy"] >= 0.55
        assert sea_m["dominant_daypart_accuracy"] >= 0.80
        assert lon_m["shap_additivity_max_error"] < 1e-4
        assert sil_m["shap_additivity_max_error"] < 1e-4
        assert lon_m["noise_ceiling"]["sampling_r2_ceiling"] > 0.80
        assert sil_m["noise_ceiling"]["sampling_r2_ceiling"] > 0.80

        # End-to-end load & single-perfume inference + exact TreeSHAP check
        schema = PerformanceFeatureSchema.from_dict(joblib.load(PERF_DIR / "feature_schema.joblib"))
        lon_model = CatBoostRegressor()
        lon_model.load_model(str(PERF_DIR / "longevity_catboost.cbm"))
        sil_model = CatBoostRegressor()
        sil_model.load_model(str(PERF_DIR / "sillage_catboost.cbm"))
        sea_model = CatBoostRegressor()
        sea_model.load_model(str(PERF_DIR / "seasonality_catboost.cbm"))

        sample_df = pd.read_parquet(GOLD_DATA_DIR / "ml_performance_dataset.parquet").head(5)
        X = build_performance_feature_frame(sample_df, schema)
        pool = Pool(X, cat_features=schema.categorical_features)

        lon_preds = lon_model.predict(pool)
        sil_preds = sil_model.predict(pool)
        sea_preds = sea_model.predict(pool)
        shap_vals = lon_model.get_feature_importance(pool, type="ShapValues")

        assert len(lon_preds) == 5
        assert len(sil_preds) == 5
        assert sea_preds.shape == (5, 5)
        assert np.allclose(shap_vals[:, :-1].sum(axis=1) + shap_vals[:, -1], lon_preds, atol=1e-4)

    def test_multi_model_benchmark_report_is_complete(self) -> None:
        bench_path = PERF_DIR / "model_benchmark_report.json"
        if not bench_path.exists():
            pytest.skip("Multi-model benchmark report not generated yet.")
        bench = json.loads(bench_path.read_text(encoding="utf-8"))
        for target in ("longevity", "sillage"):
            lb = bench["targets"][target]["leaderboard"]
            assert len(lb) == 6
            models = {entry["model"] for entry in lb}
            assert {"DummyMean", "Ridge", "RandomForest", "HistGradientBoosting", "LightGBM", "CatBoost"} == models
            # Best gradient boosted model must beat both linear Ridge and baseline DummyMean
            rmse_by_model = {entry["model"]: entry["test_rmse"] for entry in lb}
            assert rmse_by_model["CatBoost"] < rmse_by_model["Ridge"] < rmse_by_model["DummyMean"]
            assert rmse_by_model["LightGBM"] < rmse_by_model["Ridge"] < rmse_by_model["DummyMean"]
