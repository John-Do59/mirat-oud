"""Mir'at Oud — Automated Scheduled Data Refresh, Atomic Rollback & Drift-Triggered Retraining.

Orchestrates the recurring update of the Mir'at Oud data & ML lifecycle (RNCP37827 C1 & C13):
  1. Snapshot & rotate timestamped backups of `data/gold/mirat_oud.duckdb`.
  2. Optionally re-ingest raw Kaggle datasets (Brick 1a/1b/2 with SHA-256 manifest)
     and rebuild the Medallion pipeline (`Bronze -> Silver -> Gold`).
  3. Run the 20 Pydantic Gold Data Contracts (`data_contracts.py --strict`).
     On any contract failure, automatically restores the previous DuckDB backup
     via atomic `os.replace()` and aborts before touching production models.
  4. Evaluate statistical Data Drift (PSI + Two-Sample KS-test + TVD) against
     the frozen `reference_profile.json`.
  5. Conditionally trigger full MLOps retraining (`run_ml_training.py`) and
     MLflow `@champion` registry sync whenever `retrain_recommended=True`
     (PSI >= 0.25) or `--force-retrain` is requested.
  6. Emit a structured JSON audit report (`models/monitoring/refresh_run_report.json`).

Usage:
    python scripts/automated_refresh.py --dry-run
    python scripts/automated_refresh.py --ingest --retrain-on-drift
    python scripts/automated_refresh.py --skip-ingest --force-retrain
"""

from __future__ import annotations

import argparse
import logging
import os
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Literal

from pydantic import BaseModel, Field

SCRIPT_DIR = Path(__file__).resolve().parent
PIPELINE_ROOT = SCRIPT_DIR.parent
DEFAULT_DUCKDB_PATH = PIPELINE_ROOT / "data" / "gold" / "mirat_oud.duckdb"
DEFAULT_BACKUP_DIR = PIPELINE_ROOT / "data" / "gold" / "backups"
DEFAULT_REF_PROFILE_PATH = PIPELINE_ROOT / "models" / "monitoring" / "reference_profile.json"
DEFAULT_REFRESH_REPORT_PATH = PIPELINE_ROOT / "models" / "monitoring" / "refresh_run_report.json"

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.automated_refresh")


class RefreshRunReport(BaseModel):
    """Structured audit report produced by every scheduled or manual refresh run."""

    report_version: str = "1.1.0"
    started_at_utc: str
    finished_at_utc: str
    duration_seconds: float
    mode: Literal["dry_run", "external_apis_only", "full_refresh", "medallion_only"]
    status: Literal["SUCCESS", "ROLLED_BACK", "FAILED"]
    ingest_executed: bool = False
    sources_refreshed: list[str] = Field(default_factory=list)
    external_sources_status: dict[str, str] = Field(default_factory=dict)
    backup_path: str | None = None
    rolled_back: bool = False
    contracts_status: Literal["PASS", "FAIL", "SKIPPED"] = "SKIPPED"
    contracts_passed: int = 0
    contracts_total: int = 0
    drift_status: Literal["OK", "WARNING", "DRIFT_DETECTED", "SKIPPED"] = "SKIPPED"
    drift_max_psi: float | None = None
    retrain_recommended: bool = False
    retrain_executed: bool = False
    mlflow_synced: bool = False
    notes: list[str] = Field(default_factory=list)


def backup_duckdb(
    duckdb_path: Path,
    backup_dir: Path,
    keep_backups: int = 5,
    timestamp_tag: str | None = None,
) -> Path | None:
    """Create a timestamped snapshot of `mirat_oud.duckdb` and rotate older backups."""
    if not duckdb_path.exists():
        logger.warning("No existing DuckDB file at %s; skipping pre-refresh backup.", duckdb_path)
        return None

    backup_dir.mkdir(parents=True, exist_ok=True)
    tag = timestamp_tag or datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup_path = backup_dir / f"{duckdb_path.stem}_{tag}.duckdb.bak"
    shutil.copy2(duckdb_path, backup_path)
    logger.info("Created DuckDB backup -> %s (%.2f MB)", backup_path, backup_path.stat().st_size / 1e6)

    # Retain only the newest `keep_backups` snapshots
    if keep_backups >= 1:
        existing = sorted(backup_dir.glob(f"{duckdb_path.stem}_*.duckdb.bak"))
        for stale in existing[:-keep_backups]:
            stale.unlink(missing_ok=True)
            logger.info("Rotated stale backup -> %s", stale.name)

    return backup_path


def restore_duckdb_backup(backup_path: Path | None, target_path: Path) -> bool:
    """Atomically restore the previous DuckDB backup after a failed refresh or contract gate."""
    if backup_path is None or not backup_path.exists():
        logger.error("Cannot rollback: backup file missing (%s).", backup_path)
        return False

    target_path.parent.mkdir(parents=True, exist_ok=True)
    staged = target_path.with_suffix(".duckdb.rollback.tmp")
    shutil.copy2(backup_path, staged)
    os.replace(staged, target_path)
    logger.warning("Atomic rollback completed: restored %s -> %s", backup_path.name, target_path)
    return True


def _default_run_external_apis() -> dict[str, Any]:
    from ingest_external_apis import ingest_all_external_sources

    return ingest_all_external_sources(offline_fallback=True, update_reference=True)


def _default_run_medallion(ingest: bool, force_ingest: bool) -> None:
    cmd = [sys.executable, str(SCRIPT_DIR / "run_medallion.py")]
    if ingest:
        cmd.extend(["--ingest", "--sources", "all"])
    if force_ingest:
        cmd.append("--force-ingest")
    logger.info("Executing Medallion orchestrator: %s", " ".join(cmd))
    subprocess.run(cmd, check=True)


def _default_evaluate_contracts(duckdb_path: Path) -> dict[str, Any]:
    from data_contracts import DEFAULT_REPORT_PATH, evaluate_data_contracts

    report = evaluate_data_contracts(duckdb_path)
    DEFAULT_REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    DEFAULT_REPORT_PATH.write_text(report.model_dump_json(indent=2), encoding="utf-8")
    return {
        "status": report.status,
        "passed": report.passed_checks,
        "total": report.total_checks,
        "failed_errors": report.failed_errors,
    }


def _default_evaluate_drift(duckdb_path: Path, ref_profile_path: Path) -> dict[str, Any]:
    from detect_drift import (
        DEFAULT_REPORT_PATH,
        ReferenceProfile,
        evaluate_drift,
        load_monitoring_dataframe,
    )

    if not ref_profile_path.exists():
        return {
            "global_status": "SKIPPED",
            "max_psi": None,
            "retrain_recommended": False,
            "note": f"Reference profile not found at {ref_profile_path}",
        }

    ref_profile = ReferenceProfile.model_validate_json(ref_profile_path.read_text(encoding="utf-8"))
    cur_df = load_monitoring_dataframe(duckdb_path)
    report = evaluate_drift(ref_profile, cur_df, simulated_drift=False)
    DEFAULT_REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    DEFAULT_REPORT_PATH.write_text(report.model_dump_json(indent=2), encoding="utf-8")
    return {
        "global_status": report.global_status,
        "max_psi": report.max_psi,
        "retrain_recommended": report.retrain_recommended,
        "drifted_features": report.drifted_features,
    }


def _default_run_training(skip_mlflow: bool = False) -> None:
    cmd = [sys.executable, str(SCRIPT_DIR / "run_ml_training.py")]
    if skip_mlflow:
        cmd.append("--skip-mlflow")
    logger.info("Executing MLOps retraining pipeline: %s", " ".join(cmd))
    subprocess.run(cmd, check=True)


def run_automated_refresh(
    *,
    duckdb_path: Path = DEFAULT_DUCKDB_PATH,
    backup_dir: Path = DEFAULT_BACKUP_DIR,
    ref_profile_path: Path = DEFAULT_REF_PROFILE_PATH,
    report_path: Path = DEFAULT_REFRESH_REPORT_PATH,
    ingest: bool = False,
    external_apis_only: bool = False,
    force_ingest: bool = False,
    retrain_on_drift: bool = True,
    force_retrain: bool = False,
    skip_mlflow: bool = False,
    dry_run: bool = False,
    keep_backups: int = 5,
    external_runner: Callable[[], dict[str, Any]] = _default_run_external_apis,
    medallion_runner: Callable[[bool, bool], None] = _default_run_medallion,
    contracts_runner: Callable[[Path], dict[str, Any]] = _default_evaluate_contracts,
    drift_runner: Callable[[Path, Path], dict[str, Any]] = _default_evaluate_drift,
    training_runner: Callable[[bool], None] = _default_run_training,
) -> RefreshRunReport:
    """Execute the full automated multi-source refresh with contract gate, rollback & drift retraining."""
    started_at = datetime.now(timezone.utc).isoformat()
    t0 = time.perf_counter()
    notes: list[str] = []
    sources_refreshed: list[str] = []
    external_sources_status: dict[str, str] = {}

    mode: Literal["dry_run", "external_apis_only", "full_refresh", "medallion_only"]
    if dry_run:
        mode = "dry_run"
    elif external_apis_only:
        mode = "external_apis_only"
    elif ingest:
        mode = "full_refresh"
    else:
        mode = "medallion_only"

    backup_path: Path | None = None
    rolled_back = False
    contracts_status: Literal["PASS", "FAIL", "SKIPPED"] = "SKIPPED"
    contracts_passed = 0
    contracts_total = 0
    drift_status: Literal["OK", "WARNING", "DRIFT_DETECTED", "SKIPPED"] = "SKIPPED"
    drift_max_psi: float | None = None
    retrain_recommended = False
    retrain_executed = False
    mlflow_synced = False
    status: Literal["SUCCESS", "ROLLED_BACK", "FAILED"] = "SUCCESS"

    try:
        if dry_run:
            notes.append("Dry-run mode: skipped external ingestion, DuckDB mutation, and model training.")
            if duckdb_path.exists():
                c_res = contracts_runner(duckdb_path)
                contracts_status = c_res["status"]
                contracts_passed = int(c_res["passed"])
                contracts_total = int(c_res["total"])
                if contracts_status != "PASS":
                    status = "FAILED"
                    notes.append("Existing Gold warehouse failed data contracts during dry-run.")
                else:
                    d_res = drift_runner(duckdb_path, ref_profile_path)
                    drift_status = d_res["global_status"]
                    drift_max_psi = d_res.get("max_psi")
                    retrain_recommended = bool(d_res.get("retrain_recommended", False))
                    if d_res.get("note"):
                        notes.append(str(d_res["note"]))
            else:
                notes.append(
                    f"Gold warehouse not present at {duckdb_path} (expected on lightweight CI runner); preflight OK."
                )
        elif external_apis_only:
            # Refresh all 5 zero-key external sources (Frankfurter ECB v2, Pyrfume GoodScents, PubChem NIH, HF 10ml, HF Scento)
            ext_summary = external_runner()
            for src_key, payload in ext_summary.items():
                src_status = str(payload.get("status", "ok")) if isinstance(payload, dict) else "ok"
                external_sources_status[src_key] = src_status
                sources_refreshed.append(src_key)
            notes.append(
                f"Refreshed {len(sources_refreshed)} zero-key external sources: "
                + ", ".join(sources_refreshed)
                + "."
            )
            if duckdb_path.exists():
                c_res = contracts_runner(duckdb_path)
                contracts_status = c_res["status"]
                contracts_passed = int(c_res["passed"])
                contracts_total = int(c_res["total"])
                if contracts_status != "PASS":
                    status = "FAILED"
                    notes.append("Gold warehouse failed contracts check after external refresh.")
            else:
                notes.append(
                    "Lightweight CI runner without Kaggle DuckDB: external APIs & Hugging Face manifests refreshed cleanly."
                )
        else:
            # 1. Pre-refresh snapshot for atomic rollback
            backup_path = backup_duckdb(duckdb_path, backup_dir, keep_backups=keep_backups)

            # 2. Rebuild Medallion layers (optional Multi-Source re-ingest -> Bronze -> Silver -> Gold)
            medallion_runner(ingest, force_ingest)
            if ingest:
                sources_refreshed.extend(
                    [
                        "kaggle_primary",
                        "kaggle_olga",
                        "kaggle_ecommerce",
                        "frankfurter_fx",
                        "pyrfume_goodscents",
                        "pubchem_molecules",
                        "hf_10ml_prices",
                        "hf_scento",
                    ]
                )

            # 3. Strict 24-check Data Contracts Gate (rollback on any error)
            c_res = contracts_runner(duckdb_path)
            contracts_status = c_res["status"]
            contracts_passed = int(c_res["passed"])
            contracts_total = int(c_res["total"])

            if contracts_status != "PASS":
                rolled_back = restore_duckdb_backup(backup_path, duckdb_path)
                status = "ROLLED_BACK" if rolled_back else "FAILED"
                notes.append(
                    f"Data contracts failed ({contracts_passed}/{contracts_total}); "
                    + ("rolled back to previous DuckDB snapshot." if rolled_back else "rollback unavailable.")
                )
            else:
                # 4. Automated Statistical Drift Detection (PSI + KS-test + TVD)
                d_res = drift_runner(duckdb_path, ref_profile_path)
                drift_status = d_res["global_status"]
                drift_max_psi = d_res.get("max_psi")
                retrain_recommended = bool(d_res.get("retrain_recommended", False))
                if d_res.get("note"):
                    notes.append(str(d_res["note"]))

                # 5. Conditional MLOps Retraining & MLflow `@champion` Sync
                should_retrain = force_retrain or (retrain_on_drift and retrain_recommended)
                if should_retrain:
                    reason = "force_retrain=True" if force_retrain else f"drift={drift_status} (max_psi={drift_max_psi})"
                    notes.append(f"Triggered automated MLOps retraining ({reason}).")
                    training_runner(skip_mlflow)
                    retrain_executed = True
                    mlflow_synced = not skip_mlflow
                else:
                    notes.append(
                        f"Data distribution stable (drift={drift_status}, max_psi={drift_max_psi}); "
                        "production @champion models retained."
                    )
    except Exception as exc:
        logger.exception("Automated refresh encountered an unexpected error: %s", exc)
        if not dry_run and not external_apis_only and backup_path is not None:
            rolled_back = restore_duckdb_backup(backup_path, duckdb_path)
            status = "ROLLED_BACK" if rolled_back else "FAILED"
        else:
            status = "FAILED"
        notes.append(f"Error: {exc}")

    finished_at = datetime.now(timezone.utc).isoformat()
    report = RefreshRunReport(
        started_at_utc=started_at,
        finished_at_utc=finished_at,
        duration_seconds=round(time.perf_counter() - t0, 2),
        mode=mode,
        status=status,
        ingest_executed=bool((ingest or external_apis_only) and not dry_run),
        sources_refreshed=sources_refreshed,
        external_sources_status=external_sources_status,
        backup_path=str(backup_path) if backup_path else None,
        rolled_back=rolled_back,
        contracts_status=contracts_status,
        contracts_passed=contracts_passed,
        contracts_total=contracts_total,
        drift_status=drift_status,
        drift_max_psi=drift_max_psi,
        retrain_recommended=retrain_recommended,
        retrain_executed=retrain_executed,
        mlflow_synced=mlflow_synced,
        notes=notes,
    )

    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(report.model_dump_json(indent=2), encoding="utf-8")
    logger.info(
        "Refresh run finished | status=%s | contracts=%s (%d/%d) | drift=%s | retrained=%s | report=%s",
        report.status,
        report.contracts_status,
        report.contracts_passed,
        report.contracts_total,
        report.drift_status,
        report.retrain_executed,
        report_path,
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Automated Mir'at Oud data refresh, rollback gate & drift-triggered retraining."
    )
    parser.add_argument(
        "--ingest",
        action="store_true",
        help="Re-download Kaggle + Brick 4 external sources before running Medallion.",
    )
    parser.add_argument(
        "--external-apis-only",
        action="store_true",
        help="Refresh only the 5 zero-key external sources (Frankfurter ECB v2, Pyrfume GoodScents, PubChem NIH 85 molecules, HF 10ml, HF Scento).",
    )
    parser.add_argument(
        "--force-ingest",
        action="store_true",
        help="Force fresh download from Kaggle even if cached locally.",
    )
    parser.add_argument(
        "--retrain-on-drift",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Automatically run MLOps retraining + MLflow sync when PSI >= 0.25 (default: True).",
    )
    parser.add_argument(
        "--force-retrain",
        action="store_true",
        help="Force MLOps retraining even if no drift is detected.",
    )
    parser.add_argument(
        "--skip-mlflow",
        action="store_true",
        help="Skip MLflow registry sync if retraining runs.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Run non-destructive preflight validation (contracts + drift on existing Gold).",
    )
    parser.add_argument(
        "--keep-backups",
        type=int,
        default=5,
        help="Number of timestamped DuckDB backups to retain (default: 5).",
    )
    parser.add_argument(
        "--report-output",
        type=Path,
        default=DEFAULT_REFRESH_REPORT_PATH,
        help="Path for the JSON refresh audit report.",
    )
    args = parser.parse_args()

    report = run_automated_refresh(
        ingest=args.ingest,
        external_apis_only=args.external_apis_only,
        force_ingest=args.force_ingest,
        retrain_on_drift=args.retrain_on_drift,
        force_retrain=args.force_retrain,
        skip_mlflow=args.skip_mlflow,
        dry_run=args.dry_run,
        keep_backups=args.keep_backups,
        report_path=args.report_output,
    )
    if report.status != "SUCCESS":
        sys.exit(1)


if __name__ == "__main__":
    main()
