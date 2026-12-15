"""Model 2 — Performance Predictor (CatBoost + Exact TreeSHAP).

Trains three supervised CatBoost models on `data/gold/ml_performance_dataset.parquet`:
  1. Longevity regressor (`longevity_score` in [1.0, 5.0])
  2. Sillage regressor (`sillage_score` in [1.0, 4.0])
  3. Multi-output seasonality & daypart regressor (`[winter, spring, summer, autumn, night]`)

Uses strictly leak-free train/val/test splits (80/10/10 stratified by olfactory family
and oriental house flag), fits the interpretable feature schema on train only,
validates exact TreeSHAP additivity, and exports artifacts to `models/performance/`.
"""

from __future__ import annotations

import argparse
import json
import logging
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor, Pool
from scipy.stats import spearmanr
from sklearn.metrics import accuracy_score, mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import train_test_split

from config import BRONZE_DATA_DIR, GOLD_DATA_DIR, MODELS_DIR, RANDOM_SEED
from features import (
    PerformanceFeatureSchema,
    build_performance_feature_frame,
    fit_performance_feature_schema,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.train_performance")

SEASON_TARGET_COLS = [
    "season_winter_pct",
    "season_spring_pct",
    "season_summer_pct",
    "season_autumn_pct",
    "night_pct",
]
SEASON_LABELS = ["winter", "spring", "summer", "autumn"]


def compute_noise_ceiling(
    bronze_dir: Path,
    test_perfume_ids: pd.Series,
    bucket_cols: list[str],
) -> dict[str, float]:
    """Estimate exact sampling-noise floor & theoretical R² ceiling from raw vote histograms."""
    bronze_path = bronze_dir / "perfumes.parquet"
    if not bronze_path.exists():
        return {}
    bronze = pd.read_parquet(bronze_path, columns=["id", *bucket_cols])
    bronze["perfume_id"] = bronze["id"].astype("int64").astype("string")
    subset = bronze[bronze["perfume_id"].isin(set(test_perfume_ids.astype(str)))]
    if subset.empty:
        return {}

    counts = subset[bucket_cols].fillna(0).clip(lower=0).to_numpy(dtype=np.float64)
    n_i = counts.sum(axis=1)
    valid = n_i >= 2
    counts = counts[valid]
    n_i = n_i[valid]
    vals = np.arange(1, len(bucket_cols) + 1, dtype=np.float64)
    mu_i = (counts @ vals) / n_i
    within_var = np.sum(counts * (vals[None, :] - mu_i[:, None]) ** 2, axis=1) / (n_i - 1.0)

    sampling_noise_var = float(np.mean(within_var / n_i))
    total_var = float(np.var(mu_i))
    ceiling_r2 = max(0.0, 1.0 - (sampling_noise_var / total_var)) if total_var > 0 else 0.0
    return {
        "total_target_variance": round(total_var, 4),
        "sampling_noise_variance": round(sampling_noise_var, 4),
        "min_theoretical_rmse": round(float(np.sqrt(sampling_noise_var)), 4),
        "sampling_r2_ceiling": round(ceiling_r2, 4),
        "avg_within_rater_sd": round(float(np.sqrt(np.mean(within_var))), 4),
    }


def compute_shap_summary(
    model: CatBoostRegressor,
    X_sample: pd.DataFrame,
    schema: PerformanceFeatureSchema,
    top_k: int = 20,
) -> tuple[list[dict[str, object]], float]:
    """Compute exact CatBoost TreeSHAP values and verify additivity invariant."""
    pool = Pool(X_sample, cat_features=schema.categorical_features)
    shap_matrix = model.get_feature_importance(pool, type="ShapValues")
    preds = model.predict(pool)

    # Last column of CatBoost ShapValues is the expected value (base value)
    reconstructed = shap_matrix[:, :-1].sum(axis=1) + shap_matrix[:, -1]
    max_abs_err = float(np.max(np.abs(reconstructed - preds)))

    mean_abs_shap = np.mean(np.abs(shap_matrix[:, :-1]), axis=0)
    mean_signed_shap = np.mean(shap_matrix[:, :-1], axis=0)
    top_idx = np.argsort(mean_abs_shap)[::-1][:top_k]

    summary = []
    for idx in top_idx:
        feat = schema.feature_names[int(idx)]
        summary.append(
            {
                "feature": feat,
                "label": schema.human_labels.get(feat, feat),
                "mean_abs_shap": round(float(mean_abs_shap[int(idx)]), 5),
                "mean_signed_shap": round(float(mean_signed_shap[int(idx)]), 5),
            }
        )
    return summary, max_abs_err


def explain_single_perfume(
    model: CatBoostRegressor,
    X_row: pd.DataFrame,
    schema: PerformanceFeatureSchema,
    top_k: int = 8,
) -> dict[str, Any]:
    """Produce a local SHAP explanation for a single perfume."""
    pool = Pool(X_row, cat_features=schema.categorical_features)
    shap_row = model.get_feature_importance(pool, type="ShapValues")[0]
    base_value = float(shap_row[-1])
    contribs = shap_row[:-1]
    pred = float(model.predict(pool)[0])

    # Only rank non-zero input features (or categoricals) so explanations reflect actual notes/accords
    row_vals = X_row.iloc[0]
    active_indices = [
        i
        for i, fname in enumerate(schema.feature_names)
        if fname in schema.categorical_features or float(row_vals[fname]) > 0.0
    ]
    ranked = sorted(active_indices, key=lambda i: abs(float(contribs[i])), reverse=True)[:top_k]
    drivers = [
        {
            "feature": schema.feature_names[i],
            "label": schema.human_labels.get(schema.feature_names[i], schema.feature_names[i]),
            "shap_impact": round(float(contribs[i]), 4),
            "direction": "positive" if contribs[i] >= 0 else "negative",
        }
        for i in ranked
    ]
    return {
        "prediction": round(pred, 4),
        "base_value": round(base_value, 4),
        "top_drivers": drivers,
    }


def train_scalar_regressor(
    name: str,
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
    iterations: int = 1200,
) -> tuple[CatBoostRegressor, dict[str, Any]]:
    """Train and evaluate a weighted CatBoostRegressor with early stopping."""
    logger.info(
        "Training %s CatBoostRegressor (train=%d, val=%d, test=%d) ...",
        name,
        len(X_train),
        len(X_val),
        len(X_test),
    )
    train_pool = Pool(
        X_train, label=y_train, weight=w_train, cat_features=schema.categorical_features
    )
    val_pool = Pool(
        X_val, label=y_val, weight=w_val, cat_features=schema.categorical_features
    )
    test_pool = Pool(X_test, cat_features=schema.categorical_features)

    model = CatBoostRegressor(
        loss_function="RMSE",
        eval_metric="RMSE",
        iterations=iterations,
        learning_rate=0.05,
        depth=6,
        l2_leaf_reg=5.0,
        random_seed=RANDOM_SEED,
        early_stopping_rounds=80,
        allow_writing_files=False,
        thread_count=-1,
        verbose=200,
    )
    model.fit(train_pool, eval_set=val_pool, use_best_model=True)

    raw_preds = model.predict(test_pool)
    preds = np.clip(raw_preds, clip_bounds[0], clip_bounds[1])

    baseline_pred = np.full_like(y_test, float(np.mean(y_train)))
    baseline_rmse = float(root_mean_squared_error(y_test, baseline_pred))
    rmse = float(root_mean_squared_error(y_test, preds))
    mae = float(mean_absolute_error(y_test, preds))
    r2 = float(r2_score(y_test, preds))
    spearman_corr = float(spearmanr(y_test, preds).statistic)

    # SHAP global summary & exact additivity check on up to 2,000 test perfumes
    shap_sample_n = min(2000, len(X_test))
    X_shap = X_test.iloc[:shap_sample_n]
    shap_top, shap_max_err = compute_shap_summary(model, X_shap, schema, top_k=20)
    assert shap_max_err < 1e-3, f"SHAP additivity check failed ({shap_max_err})"

    metrics = {
        "train_rows": int(len(X_train)),
        "val_rows": int(len(X_val)),
        "test_rows": int(len(X_test)),
        "best_iteration": int(model.get_best_iteration()),
        "test_rmse": round(rmse, 4),
        "baseline_rmse": round(baseline_rmse, 4),
        "rmse_improvement_pct": round((1.0 - rmse / baseline_rmse) * 100.0, 2),
        "test_mae": round(mae, 4),
        "test_r2": round(r2, 4),
        "test_spearman_rho": round(spearman_corr, 4),
        "shap_additivity_max_error": round(shap_max_err, 8),
        "top_20_shap_features": shap_top,
    }
    logger.info(
        "%s test metrics | RMSE=%.4f (baseline=%.4f, -%.1f%%) | MAE=%.4f | R2=%.4f | Spearman=%.4f | SHAP_err=%.2e",
        name,
        rmse,
        baseline_rmse,
        metrics["rmse_improvement_pct"],
        mae,
        r2,
        spearman_corr,
        shap_max_err,
    )
    return model, metrics


def train_seasonality_regressor(
    X_train: pd.DataFrame,
    y_train: np.ndarray,
    w_train: np.ndarray,
    X_val: pd.DataFrame,
    y_val: np.ndarray,
    w_val: np.ndarray,
    X_test: pd.DataFrame,
    y_test: np.ndarray,
    schema: PerformanceFeatureSchema,
    iterations: int = 1000,
) -> tuple[CatBoostRegressor, dict[str, Any]]:
    """Train a MultiRMSE CatBoostRegressor for [winter, spring, summer, autumn, night] proportions."""
    logger.info(
        "Training seasonality MultiRMSE CatBoostRegressor (train=%d, val=%d, test=%d) ...",
        len(X_train),
        len(X_val),
        len(X_test),
    )
    train_pool = Pool(
        X_train, label=y_train, weight=w_train, cat_features=schema.categorical_features
    )
    val_pool = Pool(
        X_val, label=y_val, weight=w_val, cat_features=schema.categorical_features
    )
    test_pool = Pool(X_test, cat_features=schema.categorical_features)

    model = CatBoostRegressor(
        loss_function="MultiRMSE",
        eval_metric="MultiRMSE",
        iterations=iterations,
        learning_rate=0.06,
        depth=6,
        l2_leaf_reg=5.0,
        random_seed=RANDOM_SEED,
        early_stopping_rounds=70,
        allow_writing_files=False,
        thread_count=-1,
        verbose=200,
    )
    model.fit(train_pool, eval_set=val_pool, use_best_model=True)

    raw_preds = np.clip(model.predict(test_pool), 0.0, 1.0)
    # Re-normalize the 4 season probabilities so they sum to 1.0
    season_preds = raw_preds[:, :4]
    season_sums = np.clip(season_preds.sum(axis=1, keepdims=True), 1e-6, None)
    season_preds = season_preds / season_sums
    night_preds = raw_preds[:, 4]

    per_target_mae = {
        SEASON_LABELS[i]: round(float(mean_absolute_error(y_test[:, i], season_preds[:, i])), 4)
        for i in range(4)
    }
    per_target_mae["night_pct"] = round(float(mean_absolute_error(y_test[:, 4], night_preds)), 4)

    true_dom_season = np.argmax(y_test[:, :4], axis=1)
    pred_dom_season = np.argmax(season_preds, axis=1)
    dom_season_acc = float(accuracy_score(true_dom_season, pred_dom_season))

    # Top-2 season accuracy (many versatile fragrances tie between two adjacent seasons)
    top2_preds = np.argsort(season_preds, axis=1)[:, -2:]
    top2_acc = float(
        np.mean([true_dom_season[i] in top2_preds[i] for i in range(len(true_dom_season))])
    )

    true_is_night = (y_test[:, 4] >= 0.5).astype(int)
    pred_is_night = (night_preds >= 0.5).astype(int)
    daypart_acc = float(accuracy_score(true_is_night, pred_is_night))

    metrics = {
        "train_rows": int(len(X_train)),
        "val_rows": int(len(X_val)),
        "test_rows": int(len(X_test)),
        "best_iteration": int(model.get_best_iteration()),
        "per_target_mae": per_target_mae,
        "dominant_season_top1_accuracy": round(dom_season_acc, 4),
        "dominant_season_top2_accuracy": round(top2_acc, 4),
        "dominant_daypart_accuracy": round(daypart_acc, 4),
    }
    logger.info(
        "Seasonality test metrics | DomSeason Top1=%.4f (Top2=%.4f) | Day/Night Acc=%.4f | MAE=%s",
        dom_season_acc,
        top2_acc,
        daypart_acc,
        per_target_mae,
    )
    return model, metrics


def train_and_export_performance(
    gold_dir: Path = GOLD_DATA_DIR,
    models_dir: Path = MODELS_DIR,
    iterations: int = 1200,
) -> dict[str, Any]:
    """Train Longevity, Sillage, and Seasonality CatBoost models + SHAP metadata."""
    t0 = time.perf_counter()
    np.random.seed(RANDOM_SEED)

    ml_path = gold_dir / "ml_performance_dataset.parquet"
    if not ml_path.exists():
        raise FileNotFoundError(f"Missing Gold ML performance dataset: {ml_path}")

    df = pd.read_parquet(ml_path).reset_index(drop=True)
    logger.info("Loaded Gold ml_performance_dataset: %d rows", len(df))

    # Stratified 80 / 10 / 10 split on (olfactory_family + is_oriental_house)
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

    # Fit interpretable v2 vocabulary strictly on train split (zero leakage)
    logger.info(
        "Fitting v2 feature schema (top 75 accords + top 350 notes + concentration + brand_grouped) on train split ..."
    )
    schema = fit_performance_feature_schema(
        train_df,
        top_n_accords=75,
        top_n_notes=350,
        min_brand_count=5,
        include_brand=True,
    )
    logger.info(
        "Feature schema v2 ready: %d total features (%d known houses).",
        len(schema.feature_names),
        len(schema.known_brands),
    )

    X_train_all = build_performance_feature_frame(train_df, schema)
    X_val_all = build_performance_feature_frame(val_df, schema)
    X_test_all = build_performance_feature_frame(test_df, schema)

    # Compute exact Noise Ceiling on held-out test histograms
    lon_te_ids = test_df.loc[test_df["is_valid_longevity_target"], "perfume_id"]
    sil_te_ids = test_df.loc[test_df["is_valid_sillage_target"], "perfume_id"]
    lon_ceiling = compute_noise_ceiling(
        BRONZE_DATA_DIR, lon_te_ids, [f"longevity_b{i}" for i in range(1, 6)]
    )
    sil_ceiling = compute_noise_ceiling(
        BRONZE_DATA_DIR, sil_te_ids, [f"sillage_b{i}" for i in range(1, 5)]
    )

    # Quick ablation: composition-only (no brand_grouped) vs full v2 (with brand_grouped)
    schema_no_brand = fit_performance_feature_schema(
        train_df,
        top_n_accords=75,
        top_n_notes=350,
        min_brand_count=5,
        include_brand=False,
    )
    X_tr_nb = X_train_all[schema_no_brand.feature_names]
    X_va_nb = X_val_all[schema_no_brand.feature_names]
    X_te_nb = X_test_all[schema_no_brand.feature_names]

    # 1. Longevity model (full v2 + composition-only ablation)
    lon_tr_m = train_df["is_valid_longevity_target"].to_numpy(dtype=bool)
    lon_va_m = val_df["is_valid_longevity_target"].to_numpy(dtype=bool)
    lon_te_m = test_df["is_valid_longevity_target"].to_numpy(dtype=bool)
    _, lon_nb_metrics = train_scalar_regressor(
        name="longevity_composition_only",
        X_train=X_tr_nb.loc[lon_tr_m].reset_index(drop=True),
        y_train=train_df.loc[lon_tr_m, "longevity_score"].to_numpy(dtype=np.float32),
        w_train=np.log1p(train_df.loc[lon_tr_m, "longevity_votes"].to_numpy(dtype=np.float32)),
        X_val=X_va_nb.loc[lon_va_m].reset_index(drop=True),
        y_val=val_df.loc[lon_va_m, "longevity_score"].to_numpy(dtype=np.float32),
        w_val=np.log1p(val_df.loc[lon_va_m, "longevity_votes"].to_numpy(dtype=np.float32)),
        X_test=X_te_nb.loc[lon_te_m].reset_index(drop=True),
        y_test=test_df.loc[lon_te_m, "longevity_score"].to_numpy(dtype=np.float32),
        schema=schema_no_brand,
        clip_bounds=(1.0, 5.0),
        iterations=iterations,
    )
    lon_model, lon_metrics = train_scalar_regressor(
        name="longevity",
        X_train=X_train_all.loc[lon_tr_m].reset_index(drop=True),
        y_train=train_df.loc[lon_tr_m, "longevity_score"].to_numpy(dtype=np.float32),
        w_train=np.log1p(train_df.loc[lon_tr_m, "longevity_votes"].to_numpy(dtype=np.float32)),
        X_val=X_val_all.loc[lon_va_m].reset_index(drop=True),
        y_val=val_df.loc[lon_va_m, "longevity_score"].to_numpy(dtype=np.float32),
        w_val=np.log1p(val_df.loc[lon_va_m, "longevity_votes"].to_numpy(dtype=np.float32)),
        X_test=X_test_all.loc[lon_te_m].reset_index(drop=True),
        y_test=test_df.loc[lon_te_m, "longevity_score"].to_numpy(dtype=np.float32),
        schema=schema,
        clip_bounds=(1.0, 5.0),
        iterations=iterations,
    )
    lon_metrics["noise_ceiling"] = lon_ceiling
    if lon_ceiling.get("sampling_r2_ceiling"):
        lon_metrics["pct_of_sampling_ceiling_r2"] = round(
            (lon_metrics["test_r2"] / lon_ceiling["sampling_r2_ceiling"]) * 100.0, 2
        )
    lon_metrics["composition_only_ablation"] = {
        "test_rmse": lon_nb_metrics["test_rmse"],
        "test_mae": lon_nb_metrics["test_mae"],
        "test_r2": lon_nb_metrics["test_r2"],
        "test_spearman_rho": lon_nb_metrics["test_spearman_rho"],
    }

    # 2. Sillage model (full v2 + composition-only ablation)
    sil_tr_m = train_df["is_valid_sillage_target"].to_numpy(dtype=bool)
    sil_va_m = val_df["is_valid_sillage_target"].to_numpy(dtype=bool)
    sil_te_m = test_df["is_valid_sillage_target"].to_numpy(dtype=bool)
    _, sil_nb_metrics = train_scalar_regressor(
        name="sillage_composition_only",
        X_train=X_tr_nb.loc[sil_tr_m].reset_index(drop=True),
        y_train=train_df.loc[sil_tr_m, "sillage_score"].to_numpy(dtype=np.float32),
        w_train=np.log1p(train_df.loc[sil_tr_m, "sillage_votes"].to_numpy(dtype=np.float32)),
        X_val=X_va_nb.loc[sil_va_m].reset_index(drop=True),
        y_val=val_df.loc[sil_va_m, "sillage_score"].to_numpy(dtype=np.float32),
        w_val=np.log1p(val_df.loc[sil_va_m, "sillage_votes"].to_numpy(dtype=np.float32)),
        X_test=X_te_nb.loc[sil_te_m].reset_index(drop=True),
        y_test=test_df.loc[sil_te_m, "sillage_score"].to_numpy(dtype=np.float32),
        schema=schema_no_brand,
        clip_bounds=(1.0, 4.0),
        iterations=iterations,
    )
    sil_model, sil_metrics = train_scalar_regressor(
        name="sillage",
        X_train=X_train_all.loc[sil_tr_m].reset_index(drop=True),
        y_train=train_df.loc[sil_tr_m, "sillage_score"].to_numpy(dtype=np.float32),
        w_train=np.log1p(train_df.loc[sil_tr_m, "sillage_votes"].to_numpy(dtype=np.float32)),
        X_val=X_val_all.loc[sil_va_m].reset_index(drop=True),
        y_val=val_df.loc[sil_va_m, "sillage_score"].to_numpy(dtype=np.float32),
        w_val=np.log1p(val_df.loc[sil_va_m, "sillage_votes"].to_numpy(dtype=np.float32)),
        X_test=X_test_all.loc[sil_te_m].reset_index(drop=True),
        y_test=test_df.loc[sil_te_m, "sillage_score"].to_numpy(dtype=np.float32),
        schema=schema,
        clip_bounds=(1.0, 4.0),
        iterations=iterations,
    )
    sil_metrics["noise_ceiling"] = sil_ceiling
    if sil_ceiling.get("sampling_r2_ceiling"):
        sil_metrics["pct_of_sampling_ceiling_r2"] = round(
            (sil_metrics["test_r2"] / sil_ceiling["sampling_r2_ceiling"]) * 100.0, 2
        )
    sil_metrics["composition_only_ablation"] = {
        "test_rmse": sil_nb_metrics["test_rmse"],
        "test_mae": sil_nb_metrics["test_mae"],
        "test_r2": sil_nb_metrics["test_r2"],
        "test_spearman_rho": sil_nb_metrics["test_spearman_rho"],
    }

    # 3. Seasonality + Daypart model
    sea_tr_m = (train_df["is_valid_season_target"] & train_df["is_valid_daypart_target"]).to_numpy(dtype=bool)
    sea_va_m = (val_df["is_valid_season_target"] & val_df["is_valid_daypart_target"]).to_numpy(dtype=bool)
    sea_te_m = (test_df["is_valid_season_target"] & test_df["is_valid_daypart_target"]).to_numpy(dtype=bool)
    sea_model, sea_metrics = train_seasonality_regressor(
        X_train=X_train_all.loc[sea_tr_m].reset_index(drop=True),
        y_train=train_df.loc[sea_tr_m, SEASON_TARGET_COLS].to_numpy(dtype=np.float32),
        w_train=np.log1p(train_df.loc[sea_tr_m, "season_votes"].to_numpy(dtype=np.float32)),
        X_val=X_val_all.loc[sea_va_m].reset_index(drop=True),
        y_val=val_df.loc[sea_va_m, SEASON_TARGET_COLS].to_numpy(dtype=np.float32),
        w_val=np.log1p(val_df.loc[sea_va_m, "season_votes"].to_numpy(dtype=np.float32)),
        X_test=X_test_all.loc[sea_te_m].reset_index(drop=True),
        y_test=test_df.loc[sea_te_m, SEASON_TARGET_COLS].to_numpy(dtype=np.float32),
        schema=schema,
        iterations=min(iterations, 1000),
    )

    # Sample local SHAP explanations on 3 held-out oriental test perfumes
    oriental_test_idx = test_df.index[
        test_df["is_oriental_house"] & test_df["is_valid_longevity_target"]
    ][:3]
    local_explanations = []
    for idx in oriental_test_idx:
        row_meta = test_df.loc[int(idx)]
        X_one = X_test_all.iloc[[int(idx)]]
        local_explanations.append(
            {
                "perfume_id": str(row_meta["perfume_id"]),
                "brand": str(row_meta["brand"]),
                "olfactory_family": str(row_meta["olfactory_family"]),
                "actual_longevity": round(float(row_meta["longevity_score"]), 4),
                "longevity_shap": explain_single_perfume(lon_model, X_one, schema, top_k=6),
                "actual_sillage": round(float(row_meta["sillage_score"]), 4)
                if pd.notna(row_meta["sillage_score"])
                else None,
                "sillage_shap": explain_single_perfume(sil_model, X_one, schema, top_k=6),
            }
        )

    # Persist artifacts
    out_dir = models_dir / "performance"
    out_dir.mkdir(parents=True, exist_ok=True)

    lon_path = out_dir / "longevity_catboost.cbm"
    sil_path = out_dir / "sillage_catboost.cbm"
    sea_path = out_dir / "seasonality_catboost.cbm"
    schema_path = out_dir / "feature_schema.joblib"
    report_path = out_dir / "performance_eval_report.json"

    lon_model.save_model(str(lon_path))
    sil_model.save_model(str(sil_path))
    sea_model.save_model(str(sea_path))
    joblib.dump(schema.to_dict(), schema_path, compress=3)

    report = {
        "model_suite": "catboost_performance_shap",
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "elapsed_seconds": round(time.perf_counter() - t0, 2),
        "random_seed": RANDOM_SEED,
        "feature_count": len(schema.feature_names),
        "accord_vocab_size": len(schema.accord_vocab),
        "note_vocab_size": len(schema.note_vocab),
        "models": {
            "longevity": lon_metrics,
            "sillage": sil_metrics,
            "seasonality": sea_metrics,
        },
        "sample_local_shap_explanations": local_explanations,
        "artifacts": {
            "longevity_catboost_mb": round(lon_path.stat().st_size / 1e6, 2),
            "sillage_catboost_mb": round(sil_path.stat().st_size / 1e6, 2),
            "seasonality_catboost_mb": round(sea_path.stat().st_size / 1e6, 2),
            "feature_schema_mb": round(schema_path.stat().st_size / 1e6, 2),
        },
    }
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    logger.info(
        "CatBoost performance suite complete in %.2fs -> %s",
        report["elapsed_seconds"],
        out_dir,
    )
    return report


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train CatBoost performance models with SHAP.")
    parser.add_argument("--gold-dir", type=Path, default=GOLD_DATA_DIR)
    parser.add_argument("--models-dir", type=Path, default=MODELS_DIR)
    parser.add_argument("--iterations", type=int, default=1200)
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    train_and_export_performance(
        gold_dir=args.gold_dir,
        models_dir=args.models_dir,
        iterations=args.iterations,
    )
