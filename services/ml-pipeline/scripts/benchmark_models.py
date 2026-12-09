"""Multi-Model Benchmark for Mir'at Oud Performance Prediction (Longevity & Sillage).

Compares 6 model families on the exact same leak-free 80/10/10 stratified split,
325 interpretable features, and log1p(votes) sample weights:
  1. DummyMean (baseline)
  2. Ridge Regression (regularized linear model)
  3. RandomForestRegressor (bagging)
  4. HistGradientBoostingRegressor (sklearn GBDT)
  5. LightGBM (leaf-wise GBDT with early stopping & native categoricals)
  6. CatBoost (oblivious-tree GBDT with early stopping, native categoricals & native TreeSHAP)

Computes Test RMSE (with 95% bootstrap CI), MAE, R², Spearman ρ, training time,
inference latency per 1,000 perfumes, and paired Wilcoxon test between #1 and #2.

Writes:
  - models/performance/model_benchmark_report.json
"""

from __future__ import annotations

import argparse
import json
import logging
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import lightgbm as lgb
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor, Pool
from scipy.stats import spearmanr, wilcoxon
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder, StandardScaler

from config import GOLD_DATA_DIR, MODELS_DIR, RANDOM_SEED
from features import (
    PerformanceFeatureSchema,
    build_performance_feature_frame,
    fit_performance_feature_schema,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.benchmark_models")


def bootstrap_rmse_ci(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    n_bootstrap: int = 300,
    seed: int = RANDOM_SEED,
) -> tuple[float, float]:
    """Compute 95% percentile bootstrap confidence interval for RMSE."""
    rng = np.random.default_rng(seed)
    n = len(y_true)
    sq_err = (y_true - y_pred) ** 2
    idx = rng.integers(0, n, size=(n_bootstrap, n))
    boot_rmses = np.sqrt(np.mean(sq_err[idx], axis=1))
    lo, hi = np.percentile(boot_rmses, [2.5, 97.5])
    return round(float(lo), 4), round(float(hi), 4)


def evaluate_predictions(
    model_name: str,
    family: str,
    y_true: np.ndarray,
    y_pred: np.ndarray,
    clip_bounds: tuple[float, float],
    train_seconds: float,
    infer_seconds: float,
    native_categoricals: bool,
    native_exact_shap: bool,
) -> dict[str, Any]:
    preds = np.clip(y_pred, clip_bounds[0], clip_bounds[1])
    rmse = float(root_mean_squared_error(y_true, preds))
    ci_lo, ci_hi = bootstrap_rmse_ci(y_true, preds)
    mae = float(mean_absolute_error(y_true, preds))
    r2 = float(r2_score(y_true, preds))
    if np.std(preds) > 1e-6:
        rho_raw = float(spearmanr(y_true, preds).statistic)
        rho = 0.0 if np.isnan(rho_raw) else rho_raw
    else:
        rho = 0.0

    return {
        "model": model_name,
        "family": family,
        "test_rmse": round(rmse, 4),
        "rmse_ci95_low": ci_lo,
        "rmse_ci95_high": ci_hi,
        "test_mae": round(mae, 4),
        "test_r2": round(r2, 4),
        "test_spearman_rho": round(rho, 4),
        "train_seconds": round(train_seconds, 2),
        "inference_ms_per_1000": round((infer_seconds / max(len(y_true), 1)) * 1000.0 * 1000.0, 2),
        "native_categoricals": native_categoricals,
        "native_exact_shap": native_exact_shap,
    }


def benchmark_target(
    target_name: str,
    X_train: pd.DataFrame,
    y_train: np.ndarray,
    w_train: np.ndarray,
    X_val: pd.DataFrame,
    y_val: np.ndarray,
    w_val: np.ndarray,
    X_test: pd.DataFrame,
    y_test: np.ndarray,
    schema: PerformanceFeatureSchema,
    clip_bounds: tuple[float, float],
) -> dict[str, Any]:
    """Run all 6 model families on one target and return sorted leaderboard + significance test."""
    logger.info(
        "=== Benchmarking target '%s' (train=%d, val=%d, test=%d) ===",
        target_name,
        len(X_train),
        len(X_val),
        len(X_test),
    )

    cat_cols = schema.categorical_features
    num_cols = [c for c in schema.feature_names if c not in cat_cols]

    # Pre-encoded dense numeric views for sklearn models
    ohe_ct = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore", min_frequency=10, sparse_output=False), cat_cols),
            ("num", StandardScaler(), num_cols),
        ],
        remainder="drop",
    )
    ord_ct = ColumnTransformer(
        transformers=[
            (
                "cat",
                OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1),
                cat_cols,
            ),
            ("num", "passthrough", num_cols),
        ],
        remainder="drop",
    )

    # LightGBM categorical copy (sanitize ':' and spaces which LightGBM rejects in JSON names)
    X_tr_lgb = X_train.copy()
    X_va_lgb = X_val.copy()
    X_te_lgb = X_test.copy()
    for c in cat_cols:
        cats = sorted(set(X_tr_lgb[c].astype(str)).union(set(X_va_lgb[c].astype(str))).union(set(X_te_lgb[c].astype(str))))
        dtype = pd.CategoricalDtype(categories=cats)
        X_tr_lgb[c] = X_tr_lgb[c].astype(str).astype(dtype)
        X_va_lgb[c] = X_va_lgb[c].astype(str).astype(dtype)
        X_te_lgb[c] = X_te_lgb[c].astype(str).astype(dtype)
    safe_lgb_cols = [
        "".join(ch if (ch.isalnum() or ch == "_") else "_" for ch in col)
        for col in X_tr_lgb.columns
    ]
    X_tr_lgb.columns = safe_lgb_cols
    X_va_lgb.columns = safe_lgb_cols
    X_te_lgb.columns = safe_lgb_cols

    results: list[dict[str, Any]] = []
    preds_by_model: dict[str, np.ndarray] = {}

    # 1. DummyMean baseline
    t0 = time.perf_counter()
    dummy = DummyRegressor(strategy="mean")
    dummy.fit(X_train, y_train, sample_weight=w_train)
    t_train = time.perf_counter() - t0
    t1 = time.perf_counter()
    p_dummy = dummy.predict(X_test)
    t_inf = time.perf_counter() - t1
    preds_by_model["DummyMean"] = np.clip(p_dummy, *clip_bounds)
    results.append(
        evaluate_predictions(
            "DummyMean", "Baseline", y_test, p_dummy, clip_bounds, t_train, t_inf, False, False
        )
    )

    # 2. Ridge Regression
    t0 = time.perf_counter()
    ridge = Pipeline([("prep", ohe_ct), ("reg", Ridge(alpha=10.0, random_state=RANDOM_SEED))])
    ridge.fit(X_train, y_train, reg__sample_weight=w_train)
    t_train = time.perf_counter() - t0
    t1 = time.perf_counter()
    p_ridge = ridge.predict(X_test)
    t_inf = time.perf_counter() - t1
    preds_by_model["Ridge"] = np.clip(p_ridge, *clip_bounds)
    results.append(
        evaluate_predictions(
            "Ridge", "Linear", y_test, p_ridge, clip_bounds, t_train, t_inf, False, False
        )
    )

    # 3. RandomForestRegressor
    t0 = time.perf_counter()
    X_tr_ord = ord_ct.fit_transform(X_train)
    X_te_ord = ord_ct.transform(X_test)
    rf = RandomForestRegressor(
        n_estimators=200,
        max_depth=18,
        min_samples_leaf=5,
        max_features=0.35,
        random_state=RANDOM_SEED,
        n_jobs=-1,
    )
    rf.fit(X_tr_ord, y_train, sample_weight=w_train)
    t_train = time.perf_counter() - t0
    t1 = time.perf_counter()
    p_rf = rf.predict(X_te_ord)
    t_inf = time.perf_counter() - t1
    preds_by_model["RandomForest"] = np.clip(p_rf, *clip_bounds)
    results.append(
        evaluate_predictions(
            "RandomForest", "Bagging", y_test, p_rf, clip_bounds, t_train, t_inf, False, False
        )
    )

    # 4. HistGradientBoostingRegressor (only low-cardinality categoricals <= 255 bins)
    low_card_cat_indices = [i for i, c in enumerate(cat_cols) if c != "brand_grouped"]
    t0 = time.perf_counter()
    hgb = HistGradientBoostingRegressor(
        max_iter=500,
        learning_rate=0.05,
        max_leaf_nodes=63,
        l2_regularization=5.0,
        categorical_features=low_card_cat_indices,
        early_stopping=True,
        validation_fraction=0.1,
        n_iter_no_change=40,
        random_state=RANDOM_SEED,
    )
    hgb.fit(X_tr_ord, y_train, sample_weight=w_train)
    t_train = time.perf_counter() - t0
    t1 = time.perf_counter()
    p_hgb = hgb.predict(X_te_ord)
    t_inf = time.perf_counter() - t1
    preds_by_model["HistGradientBoosting"] = np.clip(p_hgb, *clip_bounds)
    results.append(
        evaluate_predictions(
            "HistGradientBoosting",
            "GBDT (sklearn)",
            y_test,
            p_hgb,
            clip_bounds,
            t_train,
            t_inf,
            True,
            False,
        )
    )

    # 5. LightGBM
    t0 = time.perf_counter()
    lgbm = lgb.LGBMRegressor(
        n_estimators=1200,
        learning_rate=0.05,
        num_leaves=63,
        reg_lambda=5.0,
        subsample=0.8,
        subsample_freq=1,
        colsample_bytree=0.8,
        random_state=RANDOM_SEED,
        n_jobs=-1,
        verbose=-1,
    )
    lgbm.fit(
        X_tr_lgb,
        y_train,
        sample_weight=w_train,
        eval_set=[(X_va_lgb, y_val)],
        eval_sample_weight=[w_val],
        callbacks=[lgb.early_stopping(stopping_rounds=80, verbose=False)],
    )
    t_train = time.perf_counter() - t0
    t1 = time.perf_counter()
    p_lgb = lgbm.predict(X_te_lgb)
    t_inf = time.perf_counter() - t1
    preds_by_model["LightGBM"] = np.clip(p_lgb, *clip_bounds)
    results.append(
        evaluate_predictions(
            "LightGBM", "GBDT (Leaf-wise)", y_test, p_lgb, clip_bounds, t_train, t_inf, True, False
        )
    )

    # 6. CatBoost
    t0 = time.perf_counter()
    tr_pool = Pool(X_train, label=y_train, weight=w_train, cat_features=cat_cols)
    va_pool = Pool(X_val, label=y_val, weight=w_val, cat_features=cat_cols)
    te_pool = Pool(X_test, cat_features=cat_cols)
    cb = CatBoostRegressor(
        loss_function="RMSE",
        eval_metric="RMSE",
        iterations=1200,
        learning_rate=0.05,
        depth=6,
        l2_leaf_reg=5.0,
        random_seed=RANDOM_SEED,
        early_stopping_rounds=80,
        allow_writing_files=False,
        thread_count=-1,
        verbose=False,
    )
    cb.fit(tr_pool, eval_set=va_pool, use_best_model=True)
    t_train = time.perf_counter() - t0
    t1 = time.perf_counter()
    p_cb = cb.predict(te_pool)
    t_inf = time.perf_counter() - t1
    preds_by_model["CatBoost"] = np.clip(p_cb, *clip_bounds)
    results.append(
        evaluate_predictions(
            "CatBoost",
            "GBDT (Oblivious Trees)",
            y_test,
            p_cb,
            clip_bounds,
            t_train,
            t_inf,
            True,
            True,
        )
    )

    # Sort leaderboard by lowest Test RMSE
    results.sort(key=lambda r: r["test_rmse"])

    # Paired Wilcoxon signed-rank test on squared errors between #1 and #2
    top1_name = results[0]["model"]
    top2_name = results[1]["model"]
    se1 = (y_test - preds_by_model[top1_name]) ** 2
    se2 = (y_test - preds_by_model[top2_name]) ** 2
    stat, p_val = wilcoxon(se1, se2)

    for rank, r in enumerate(results, start=1):
        logger.info(
            "  #%d %-21s | RMSE=%.4f [%.4f, %.4f] | MAE=%.4f | R2=%.4f | Spearman=%.4f | Train=%.1fs",
            rank,
            r["model"],
            r["test_rmse"],
            r["rmse_ci95_low"],
            r["rmse_ci95_high"],
            r["test_mae"],
            r["test_r2"],
            r["test_spearman_rho"],
            r["train_seconds"],
        )

    return {
        "target": target_name,
        "test_rows": int(len(y_test)),
        "leaderboard": results,
        "top1_vs_top2_wilcoxon": {
            "top1_model": top1_name,
            "top2_model": top2_name,
            "rmse_delta": round(results[1]["test_rmse"] - results[0]["test_rmse"], 4),
            "wilcoxon_stat": float(stat),
            "p_value": float(p_val),
            "statistically_significant_at_005": bool(p_val < 0.05),
        },
    }


def run_benchmark(
    gold_dir: Path = GOLD_DATA_DIR,
    models_dir: Path = MODELS_DIR,
) -> dict[str, Any]:
    """Execute the full 6-model benchmark on both Longevity and Sillage."""
    t0 = time.perf_counter()
    np.random.seed(RANDOM_SEED)

    ml_path = gold_dir / "ml_performance_dataset.parquet"
    df = pd.read_parquet(ml_path).reset_index(drop=True)

    strat_key = df["olfactory_family"].astype(str) + "_" + df["is_oriental_house"].astype(str)
    train_idx, temp_idx = train_test_split(
        np.arange(len(df)),
        test_size=0.20,
        random_state=RANDOM_SEED,
        stratify=strat_key,
    )
    val_idx, test_idx = train_test_split(
        temp_idx,
        test_size=0.50,
        random_state=RANDOM_SEED,
        stratify=strat_key.iloc[temp_idx],
    )

    train_df = df.iloc[train_idx].reset_index(drop=True)
    val_df = df.iloc[val_idx].reset_index(drop=True)
    test_df = df.iloc[test_idx].reset_index(drop=True)

    schema = fit_performance_feature_schema(
        train_df,
        top_n_accords=75,
        top_n_notes=350,
        min_brand_count=5,
        include_brand=True,
    )
    X_train_all = build_performance_feature_frame(train_df, schema)
    X_val_all = build_performance_feature_frame(val_df, schema)
    X_test_all = build_performance_feature_frame(test_df, schema)

    # Target 1: Longevity
    lon_tr = train_df["is_valid_longevity_target"].to_numpy(dtype=bool)
    lon_va = val_df["is_valid_longevity_target"].to_numpy(dtype=bool)
    lon_te = test_df["is_valid_longevity_target"].to_numpy(dtype=bool)
    lon_bench = benchmark_target(
        target_name="longevity",
        X_train=X_train_all.loc[lon_tr].reset_index(drop=True),
        y_train=train_df.loc[lon_tr, "longevity_score"].to_numpy(dtype=np.float32),
        w_train=np.log1p(train_df.loc[lon_tr, "longevity_votes"].to_numpy(dtype=np.float32)),
        X_val=X_val_all.loc[lon_va].reset_index(drop=True),
        y_val=val_df.loc[lon_va, "longevity_score"].to_numpy(dtype=np.float32),
        w_val=np.log1p(val_df.loc[lon_va, "longevity_votes"].to_numpy(dtype=np.float32)),
        X_test=X_test_all.loc[lon_te].reset_index(drop=True),
        y_test=test_df.loc[lon_te, "longevity_score"].to_numpy(dtype=np.float32),
        schema=schema,
        clip_bounds=(1.0, 5.0),
    )

    # Target 2: Sillage
    sil_tr = train_df["is_valid_sillage_target"].to_numpy(dtype=bool)
    sil_va = val_df["is_valid_sillage_target"].to_numpy(dtype=bool)
    sil_te = test_df["is_valid_sillage_target"].to_numpy(dtype=bool)
    sil_bench = benchmark_target(
        target_name="sillage",
        X_train=X_train_all.loc[sil_tr].reset_index(drop=True),
        y_train=train_df.loc[sil_tr, "sillage_score"].to_numpy(dtype=np.float32),
        w_train=np.log1p(train_df.loc[sil_tr, "sillage_votes"].to_numpy(dtype=np.float32)),
        X_val=X_val_all.loc[sil_va].reset_index(drop=True),
        y_val=val_df.loc[sil_va, "sillage_score"].to_numpy(dtype=np.float32),
        w_val=np.log1p(val_df.loc[sil_va, "sillage_votes"].to_numpy(dtype=np.float32)),
        X_test=X_test_all.loc[sil_te].reset_index(drop=True),
        y_test=test_df.loc[sil_te, "sillage_score"].to_numpy(dtype=np.float32),
        schema=schema,
        clip_bounds=(1.0, 4.0),
    )

    report = {
        "benchmark": "mirat_oud_performance_model_selection",
        "executed_at_utc": datetime.now(timezone.utc).isoformat(),
        "elapsed_seconds": round(time.perf_counter() - t0, 2),
        "random_seed": RANDOM_SEED,
        "feature_count": len(schema.feature_names),
        "targets": {
            "longevity": lon_bench,
            "sillage": sil_bench,
        },
    }

    out_dir = models_dir / "performance"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "model_benchmark_report.json"
    out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    logger.info("Model benchmark complete in %.2fs -> %s", report["elapsed_seconds"], out_path)
    return report


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Benchmark 6 ML model families on Mir'at Oud targets.")
    parser.add_argument("--gold-dir", type=Path, default=GOLD_DATA_DIR)
    parser.add_argument("--models-dir", type=Path, default=MODELS_DIR)
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    run_benchmark(gold_dir=args.gold_dir, models_dir=args.models_dir)
