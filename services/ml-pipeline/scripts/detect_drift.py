"""Mir'at Oud — Automated Data & Feature Drift Detector (PSI + Two-Sample KS-Test).

Compares a frozen baseline Reference Profile (`models/monitoring/reference_profile.json`)
against the current Gold warehouse (or any incoming batch DataFrame / Parquet file).

Statistical methodology:
- Numerical features:
  * Population Stability Index (PSI) on fixed quantile bin edges derived from the reference
    distribution (Laplace epsilon smoothing 1e-6).
  * Two-Sample Kolmogorov-Smirnov test (`scipy.stats.ks_2samp`) comparing the current
    feature sample against a deterministic reference quantile subsample (n=5,000).
- Categorical features:
  * Population Stability Index (PSI) across reference categories (+ `__UNSEEN__` bucket).
  * Total Variation Distance (TVD = 0.5 * sum(|p_cur - p_ref|)).

Decision thresholds (industry standard):
- PSI < 0.10        -> OK (stable)
- 0.10 <= PSI < 0.25 -> WARNING (moderate shift, monitor)
- PSI >= 0.25       -> DRIFT_DETECTED (significant shift, retrain recommended)

Usage:
    python scripts/detect_drift.py --build-reference
    python scripts/detect_drift.py --check
    python scripts/detect_drift.py --check --simulate-drift
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

import duckdb
import numpy as np
import pandas as pd
from pydantic import BaseModel, Field
from scipy.stats import ks_2samp

SCRIPT_DIR = Path(__file__).resolve().parent
PIPELINE_ROOT = SCRIPT_DIR.parent
DEFAULT_DUCKDB_PATH = PIPELINE_ROOT / "data" / "gold" / "mirat_oud.duckdb"
DEFAULT_REF_PATH = PIPELINE_ROOT / "models" / "monitoring" / "reference_profile.json"
DEFAULT_REPORT_PATH = PIPELINE_ROOT / "models" / "monitoring" / "drift_report.json"

PSI_WARNING_THRESHOLD = 0.10
PSI_DRIFT_THRESHOLD = 0.25
KS_ALPHA = 0.01
KS_STAT_MIN_EFFECT = 0.08  # Avoid false positives from huge N with tiny KS distance
EPSILON = 1e-6
REFERENCE_SAMPLE_SIZE = 5_000
RANDOM_SEED = 42

NUMERICAL_FEATURES: tuple[str, ...] = (
    "note_count",
    "accord_count",
    "year",
    "longevity_score",
    "sillage_score",
    "rating_score",
    "season_winter_pct",
    "night_pct",
)

CATEGORICAL_FEATURES: tuple[str, ...] = (
    "olfactory_family",
    "concentration_type",
    "gender",
    "is_oriental_house",
    "dominant_season",
    "source_lineage",
)


class NumericalFeatureProfile(BaseModel):
    feature: str
    count: int
    null_rate: float
    mean: float
    std: float
    p10: float
    p50: float
    p90: float
    bin_edges: list[float]
    bin_proportions: list[float]
    ks_reference_sample: list[float]


class CategoricalFeatureProfile(BaseModel):
    feature: str
    count: int
    null_rate: float
    proportions: dict[str, float]


class ReferenceProfile(BaseModel):
    profile_version: str = "1.0.0"
    created_at_utc: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    source_path: str
    row_count: int
    numerical_features: dict[str, NumericalFeatureProfile]
    categorical_features: dict[str, CategoricalFeatureProfile]


class FeatureDriftResult(BaseModel):
    feature: str
    feature_type: Literal["numerical", "categorical"]
    psi: float
    status: Literal["OK", "WARNING", "DRIFT_DETECTED"]
    ks_statistic: float | None = None
    ks_p_value: float | None = None
    tvd: float | None = None
    ref_mean: float | None = None
    cur_mean: float | None = None
    ref_null_rate: float
    cur_null_rate: float
    unseen_categories: list[str] = Field(default_factory=list)


class DriftReport(BaseModel):
    report_version: str = "1.0.0"
    evaluated_at_utc: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    reference_created_at_utc: str
    reference_row_count: int
    current_row_count: int
    simulated_drift: bool = False
    global_status: Literal["OK", "WARNING", "DRIFT_DETECTED"]
    retrain_recommended: bool
    drifted_features: list[str]
    warning_features: list[str]
    max_psi: float
    features: list[FeatureDriftResult]


def compute_psi(ref_props: np.ndarray, cur_props: np.ndarray, eps: float = EPSILON) -> float:
    """Compute Population Stability Index with epsilon smoothing."""
    ref_safe = np.clip(np.asarray(ref_props, dtype=np.float64), eps, None)
    cur_safe = np.clip(np.asarray(cur_props, dtype=np.float64), eps, None)
    ref_safe = ref_safe / ref_safe.sum()
    cur_safe = cur_safe / cur_safe.sum()
    psi = float(np.sum((cur_safe - ref_safe) * np.log(cur_safe / ref_safe)))
    return max(0.0, round(psi, 6))


def _classify_status(psi: float, ks_stat: float | None = None, ks_pval: float | None = None) -> Literal["OK", "WARNING", "DRIFT_DETECTED"]:
    if psi >= PSI_DRIFT_THRESHOLD:
        return "DRIFT_DETECTED"
    if psi >= PSI_WARNING_THRESHOLD:
        return "WARNING"
    # Secondary guard: meaningful KS effect size with strong significance raises WARNING
    if ks_stat is not None and ks_pval is not None and ks_pval < KS_ALPHA and ks_stat >= KS_STAT_MIN_EFFECT:
        return "WARNING"
    return "OK"


def load_monitoring_dataframe(duckdb_path: Path) -> pd.DataFrame:
    """Load the monitoring feature slice from gold.catalog_perfumes."""
    cols = list(NUMERICAL_FEATURES) + list(CATEGORICAL_FEATURES)
    col_sql = ", ".join(cols)
    con = duckdb.connect(str(duckdb_path), read_only=True)
    try:
        df = con.execute(f"SELECT {col_sql} FROM gold.catalog_perfumes").fetchdf()
    finally:
        con.close()
    return df


def build_reference_profile(
    df: pd.DataFrame,
    source_path: str,
    n_bins: int = 10,
    seed: int = RANDOM_SEED,
) -> ReferenceProfile:
    """Compute frozen quantile bins, category shares, and compact KS samples."""
    rng = np.random.default_rng(seed)
    num_profiles: dict[str, NumericalFeatureProfile] = {}
    cat_profiles: dict[str, CategoricalFeatureProfile] = {}

    for col in NUMERICAL_FEATURES:
        if col not in df.columns:
            continue
        series = pd.to_numeric(df[col], errors="coerce")
        null_rate = float(series.isna().mean())
        clean = series.dropna().to_numpy(dtype=np.float64)
        if clean.size == 0:
            continue

        quantiles = np.linspace(0.0, 1.0, n_bins + 1)
        raw_edges = np.quantile(clean, quantiles)
        # Deduplicate interior edges if discrete integer feature (e.g., note_count / accord_count)
        unique_edges = np.unique(raw_edges)
        if unique_edges.size < 3:
            lo, hi = float(clean.min()), float(clean.max())
            unique_edges = np.linspace(lo, hi + 1e-6, 4)

        # Extend outer edges slightly to capture boundary values cleanly
        edges = unique_edges.copy()
        edges[0] = -math.inf
        edges[-1] = math.inf
        counts, _ = np.histogram(clean, bins=edges)
        props = (counts / counts.sum()).tolist()

        # Store finite JSON-safe interior edges only
        interior_edges = [round(float(x), 6) for x in unique_edges[1:-1]]

        if clean.size > REFERENCE_SAMPLE_SIZE:
            sample = rng.choice(clean, size=REFERENCE_SAMPLE_SIZE, replace=False)
        else:
            sample = clean
        sample_sorted = [round(float(x), 5) for x in np.sort(sample)]

        num_profiles[col] = NumericalFeatureProfile(
            feature=col,
            count=int(clean.size),
            null_rate=round(null_rate, 6),
            mean=round(float(clean.mean()), 6),
            std=round(float(clean.std()), 6),
            p10=round(float(np.quantile(clean, 0.10)), 6),
            p50=round(float(np.quantile(clean, 0.50)), 6),
            p90=round(float(np.quantile(clean, 0.90)), 6),
            bin_edges=interior_edges,
            bin_proportions=[round(float(p), 6) for p in props],
            ks_reference_sample=sample_sorted,
        )

    for col in CATEGORICAL_FEATURES:
        if col not in df.columns:
            continue
        series = df[col]
        null_rate = float(series.isna().mean())
        clean = series.dropna().astype(str)
        if clean.empty:
            continue
        vc = clean.value_counts(normalize=True)
        cat_profiles[col] = CategoricalFeatureProfile(
            feature=col,
            count=int(clean.size),
            null_rate=round(null_rate, 6),
            proportions={str(k): round(float(v), 6) for k, v in vc.items()},
        )

    return ReferenceProfile(
        source_path=source_path,
        row_count=int(len(df)),
        numerical_features=num_profiles,
        categorical_features=cat_profiles,
    )


def evaluate_drift(
    reference: ReferenceProfile,
    current_df: pd.DataFrame,
    simulated_drift: bool = False,
) -> DriftReport:
    """Compare current DataFrame distributions against the frozen ReferenceProfile."""
    results: list[FeatureDriftResult] = []
    rng = np.random.default_rng(RANDOM_SEED)

    for col, ref_prof in reference.numerical_features.items():
        if col not in current_df.columns:
            continue
        series = pd.to_numeric(current_df[col], errors="coerce")
        cur_null_rate = float(series.isna().mean())
        clean = series.dropna().to_numpy(dtype=np.float64)
        if clean.size == 0:
            results.append(
                FeatureDriftResult(
                    feature=col,
                    feature_type="numerical",
                    psi=1.0,
                    status="DRIFT_DETECTED",
                    ref_mean=ref_prof.mean,
                    cur_mean=None,
                    ref_null_rate=ref_prof.null_rate,
                    cur_null_rate=round(cur_null_rate, 6),
                )
            )
            continue

        edges = np.array([-math.inf, *ref_prof.bin_edges, math.inf], dtype=np.float64)
        cur_counts, _ = np.histogram(clean, bins=edges)
        cur_props = cur_counts / max(1, cur_counts.sum())
        psi = compute_psi(np.array(ref_prof.bin_proportions), cur_props)

        cur_sample = (
            rng.choice(clean, size=REFERENCE_SAMPLE_SIZE, replace=False)
            if clean.size > REFERENCE_SAMPLE_SIZE
            else clean
        )
        ks_res = ks_2samp(np.array(ref_prof.ks_reference_sample, dtype=np.float64), cur_sample)
        ks_stat = round(float(ks_res.statistic), 6)
        ks_pval = round(float(ks_res.pvalue), 6)
        status = _classify_status(psi, ks_stat=ks_stat, ks_pval=ks_pval)

        results.append(
            FeatureDriftResult(
                feature=col,
                feature_type="numerical",
                psi=psi,
                status=status,
                ks_statistic=ks_stat,
                ks_p_value=ks_pval,
                ref_mean=ref_prof.mean,
                cur_mean=round(float(clean.mean()), 6),
                ref_null_rate=ref_prof.null_rate,
                cur_null_rate=round(cur_null_rate, 6),
            )
        )

    for col, ref_prof in reference.categorical_features.items():
        if col not in current_df.columns:
            continue
        series = current_df[col]
        cur_null_rate = float(series.isna().mean())
        clean = series.dropna().astype(str)
        cur_vc = clean.value_counts(normalize=True).to_dict() if not clean.empty else {}

        ref_keys = list(ref_prof.proportions.keys())
        unseen = sorted(k for k in cur_vc if k not in ref_prof.proportions)

        ref_vec = [ref_prof.proportions[k] for k in ref_keys]
        cur_vec = [float(cur_vc.get(k, 0.0)) for k in ref_keys]
        if unseen:
            ref_vec.append(0.0)
            cur_vec.append(sum(float(cur_vc[k]) for k in unseen))

        psi = compute_psi(np.array(ref_vec), np.array(cur_vec))
        tvd = round(float(0.5 * np.sum(np.abs(np.array(cur_vec) - np.array(ref_vec)))), 6)
        status = _classify_status(psi)

        results.append(
            FeatureDriftResult(
                feature=col,
                feature_type="categorical",
                psi=psi,
                status=status,
                tvd=tvd,
                ref_null_rate=ref_prof.null_rate,
                cur_null_rate=round(cur_null_rate, 6),
                unseen_categories=unseen,
            )
        )

    drifted = [r.feature for r in results if r.status == "DRIFT_DETECTED"]
    warnings = [r.feature for r in results if r.status == "WARNING"]
    max_psi = max((r.psi for r in results), default=0.0)

    if drifted:
        global_status: Literal["OK", "WARNING", "DRIFT_DETECTED"] = "DRIFT_DETECTED"
    elif warnings:
        global_status = "WARNING"
    else:
        global_status = "OK"

    return DriftReport(
        reference_created_at_utc=reference.created_at_utc,
        reference_row_count=reference.row_count,
        current_row_count=int(len(current_df)),
        simulated_drift=simulated_drift,
        global_status=global_status,
        retrain_recommended=bool(drifted),
        drifted_features=drifted,
        warning_features=warnings,
        max_psi=round(max_psi, 6),
        features=results,
    )


def apply_synthetic_drift(df: pd.DataFrame, seed: int = RANDOM_SEED) -> pd.DataFrame:
    """Create a realistic drifted batch (surge of recent Oriental Extraits) for stress testing."""
    rng = np.random.default_rng(seed)
    drifted = df.sample(n=min(15_000, len(df)), random_state=seed).copy()
    drifted["year"] = rng.integers(2023, 2027, size=len(drifted)).astype(float)
    drifted["concentration_type"] = rng.choice(
        ["extrait", "edp", "oil_attar"], size=len(drifted), p=[0.60, 0.30, 0.10]
    )
    drifted["olfactory_family"] = rng.choice(
        ["amber_oriental", "gourmand", "woody_spicy"],
        size=len(drifted),
        p=[0.65, 0.25, 0.10],
    )
    drifted["longevity_score"] = np.clip(
        pd.to_numeric(drifted["longevity_score"], errors="coerce").fillna(3.5) + 0.65,
        1.0,
        5.0,
    )
    return drifted


def main() -> int:
    parser = argparse.ArgumentParser(description="Mir'at Oud Automated Data Drift Detector (PSI + KS-Test).")
    parser.add_argument("--duckdb", type=Path, default=DEFAULT_DUCKDB_PATH)
    parser.add_argument("--reference", type=Path, default=DEFAULT_REF_PATH)
    parser.add_argument("--output", type=Path, default=DEFAULT_REPORT_PATH)
    parser.add_argument("--current-parquet", type=Path, default=None, help="Optional Parquet batch to compare.")
    parser.add_argument("--build-reference", action="store_true", help="Freeze baseline reference_profile.json.")
    parser.add_argument("--check", action="store_true", help="Evaluate drift against reference_profile.json.")
    parser.add_argument("--simulate-drift", action="store_true", help="Stress-test with a synthetic drifted batch.")
    parser.add_argument("--fail-on-drift", action="store_true", help="Exit with code 2 if DRIFT_DETECTED.")
    args = parser.parse_args()

    if not args.build_reference and not args.check:
        args.check = True

    df = (
        pd.read_parquet(args.current_parquet)
        if args.current_parquet is not None
        else load_monitoring_dataframe(args.duckdb)
    )

    if args.build_reference:
        profile = build_reference_profile(df, source_path=str(args.current_parquet or args.duckdb))
        args.reference.parent.mkdir(parents=True, exist_ok=True)
        args.reference.write_text(profile.model_dump_json(indent=2), encoding="utf-8")
        print(
            f"[Drift Monitor] Reference profile frozen ({profile.row_count:,} rows, "
            f"{len(profile.numerical_features)} num + {len(profile.categorical_features)} cat features) "
            f"-> {args.reference}"
        )

    if args.check:
        if not args.reference.exists():
            print(f"[Drift Monitor] Reference profile not found at {args.reference}. Run --build-reference first.")
            return 1
        reference = ReferenceProfile.model_validate_json(args.reference.read_text(encoding="utf-8"))
        target_df = apply_synthetic_drift(df) if args.simulate_drift else df
        report = evaluate_drift(reference, target_df, simulated_drift=args.simulate_drift)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(report.model_dump_json(indent=2), encoding="utf-8")

        print(
            f"[Drift Monitor] Global={report.global_status} | max_PSI={report.max_psi:.4f} | "
            f"retrain_recommended={report.retrain_recommended} | simulated={report.simulated_drift}"
        )
        for feat in report.features:
            extra = (
                f"KS={feat.ks_statistic:.4f} (p={feat.ks_p_value:.4f})"
                if feat.feature_type == "numerical" and feat.ks_statistic is not None
                else f"TVD={feat.tvd:.4f}"
            )
            print(f"  [{feat.status:14s}] {feat.feature:22s} PSI={feat.psi:.4f} | {extra}")
        print(f"  Report written to: {args.output}")

        if args.fail_on_drift and report.global_status == "DRIFT_DETECTED":
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
