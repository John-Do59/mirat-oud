"""Unit tests for the automated data refresh, atomic rollback, and scheduled workflow."""

from __future__ import annotations

import sys
from pathlib import Path

import yaml

PIPELINE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = PIPELINE_ROOT.parents[1]
SCRIPTS_DIR = PIPELINE_ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from automated_refresh import backup_duckdb, restore_duckdb_backup, run_automated_refresh  # noqa: E402


def test_backup_duckdb_creates_snapshot_and_rotates(tmp_path: Path) -> None:
    db_file = tmp_path / "mirat_oud.duckdb"
    backup_dir = tmp_path / "backups"
    db_file.write_bytes(b"GOLD_V1")

    b1 = backup_duckdb(db_file, backup_dir, keep_backups=2, timestamp_tag="20260101T000000Z")
    b2 = backup_duckdb(db_file, backup_dir, keep_backups=2, timestamp_tag="20260201T000000Z")
    b3 = backup_duckdb(db_file, backup_dir, keep_backups=2, timestamp_tag="20260301T000000Z")

    assert b1 is not None and b2 is not None and b3 is not None
    remaining = sorted(p.name for p in backup_dir.glob("*.bak"))
    assert len(remaining) == 2
    assert remaining == [
        "mirat_oud_20260201T000000Z.duckdb.bak",
        "mirat_oud_20260301T000000Z.duckdb.bak",
    ]


def test_refresh_rolls_back_atomically_on_contract_failure(tmp_path: Path) -> None:
    db_file = tmp_path / "mirat_oud.duckdb"
    backup_dir = tmp_path / "backups"
    report_path = tmp_path / "refresh_run_report.json"
    db_file.write_bytes(b"HEALTHY_GOLD_V1")

    def fake_medallion(_ingest: bool, _force: bool) -> None:
        # Simulate a corrupted rebuild written to DuckDB
        db_file.write_bytes(b"CORRUPTED_GOLD_V2")

    def failing_contracts(_path: Path) -> dict[str, object]:
        return {"status": "FAIL", "passed": 18, "total": 20, "failed_errors": 2}

    training_called = False

    def fake_training(_skip_mlflow: bool) -> None:
        nonlocal training_called
        training_called = True

    report = run_automated_refresh(
        duckdb_path=db_file,
        backup_dir=backup_dir,
        ref_profile_path=tmp_path / "reference_profile.json",
        report_path=report_path,
        ingest=True,
        medallion_runner=fake_medallion,
        contracts_runner=failing_contracts,
        training_runner=fake_training,
    )

    assert report.status == "ROLLED_BACK"
    assert report.rolled_back is True
    assert report.contracts_status == "FAIL"
    assert report.retrain_executed is False
    assert training_called is False
    # Previous healthy DuckDB bytes must be restored atomically
    assert db_file.read_bytes() == b"HEALTHY_GOLD_V1"
    assert report_path.exists()


def test_refresh_triggers_retraining_when_drift_detected(tmp_path: Path) -> None:
    db_file = tmp_path / "mirat_oud.duckdb"
    backup_dir = tmp_path / "backups"
    report_path = tmp_path / "refresh_run_report.json"
    db_file.write_bytes(b"GOLD_V1")

    retrain_flags: list[bool] = []

    def fake_medallion(_ingest: bool, _force: bool) -> None:
        db_file.write_bytes(b"GOLD_V2_DRIFTED")

    def passing_contracts(_path: Path) -> dict[str, object]:
        return {"status": "PASS", "passed": 20, "total": 20, "failed_errors": 0}

    def drifting_check(_db: Path, _ref: Path) -> dict[str, object]:
        return {
            "global_status": "DRIFT_DETECTED",
            "max_psi": 0.34,
            "retrain_recommended": True,
            "drifted_features": ["olfactory_family", "concentration_type"],
        }

    def fake_training(skip_mlflow: bool) -> None:
        retrain_flags.append(skip_mlflow)

    report = run_automated_refresh(
        duckdb_path=db_file,
        backup_dir=backup_dir,
        ref_profile_path=tmp_path / "reference_profile.json",
        report_path=report_path,
        ingest=True,
        retrain_on_drift=True,
        medallion_runner=fake_medallion,
        contracts_runner=passing_contracts,
        drift_runner=drifting_check,
        training_runner=fake_training,
    )

    assert report.status == "SUCCESS"
    assert report.contracts_status == "PASS"
    assert report.drift_status == "DRIFT_DETECTED"
    assert report.drift_max_psi == 0.34
    assert report.retrain_recommended is True
    assert report.retrain_executed is True
    assert report.mlflow_synced is True
    assert retrain_flags == [False]
    assert db_file.read_bytes() == b"GOLD_V2_DRIFTED"


def test_refresh_skips_retraining_when_distribution_stable(tmp_path: Path) -> None:
    db_file = tmp_path / "mirat_oud.duckdb"
    db_file.write_bytes(b"GOLD_V1")
    report_path = tmp_path / "refresh_run_report.json"
    trained = False

    def fake_training(_skip_mlflow: bool) -> None:
        nonlocal trained
        trained = True

    report = run_automated_refresh(
        duckdb_path=db_file,
        backup_dir=tmp_path / "backups",
        ref_profile_path=tmp_path / "reference_profile.json",
        report_path=report_path,
        ingest=False,
        retrain_on_drift=True,
        medallion_runner=lambda _i, _f: None,
        contracts_runner=lambda _p: {"status": "PASS", "passed": 20, "total": 20, "failed_errors": 0},
        drift_runner=lambda _d, _r: {"global_status": "OK", "max_psi": 0.02, "retrain_recommended": False},
        training_runner=fake_training,
    )

    assert report.status == "SUCCESS"
    assert report.drift_status == "OK"
    assert report.retrain_executed is False
    assert trained is False


def test_dry_run_does_not_mutate_duckdb(tmp_path: Path) -> None:
    db_file = tmp_path / "mirat_oud.duckdb"
    db_file.write_bytes(b"IMMUTABLE")
    report_path = tmp_path / "refresh_run_report.json"

    report = run_automated_refresh(
        duckdb_path=db_file,
        backup_dir=tmp_path / "backups",
        ref_profile_path=tmp_path / "reference_profile.json",
        report_path=report_path,
        dry_run=True,
        contracts_runner=lambda _p: {"status": "PASS", "passed": 20, "total": 20, "failed_errors": 0},
        drift_runner=lambda _d, _r: {"global_status": "OK", "max_psi": 0.01, "retrain_recommended": False},
    )

    assert report.mode == "dry_run"
    assert report.status == "SUCCESS"
    assert report.ingest_executed is False
    assert report.backup_path is None
    assert db_file.read_bytes() == b"IMMUTABLE"


def test_restore_duckdb_backup_returns_false_when_missing(tmp_path: Path) -> None:
    assert restore_duckdb_backup(None, tmp_path / "mirat_oud.duckdb") is False
    assert restore_duckdb_backup(tmp_path / "missing.bak", tmp_path / "mirat_oud.duckdb") is False


def test_external_apis_only_refresh_updates_all_5_zero_key_sources(tmp_path: Path) -> None:
    report_path = tmp_path / "refresh_run_report.json"

    def fake_external() -> dict[str, object]:
        return {
            "frankfurter_fx": {"status": "live", "date": "2026-12-25"},
            "pyrfume_goodscents": {"status": "live", "stimuli": 4626, "behavior": 4626},
            "pubchem_molecules": {"status": "live", "molecule_count": 85, "pyrfume_enriched_count": 75},
            "hf_10ml_prices": {"status": "live", "rows": 267},
            "hf_scento": {"status": "live", "houses": 160, "materials": 420},
        }

    report = run_automated_refresh(
        duckdb_path=tmp_path / "missing_on_ci.duckdb",
        backup_dir=tmp_path / "backups",
        ref_profile_path=tmp_path / "reference_profile.json",
        report_path=report_path,
        external_apis_only=True,
        external_runner=fake_external,
    )

    assert report.mode == "external_apis_only"
    assert report.status == "SUCCESS"
    assert report.ingest_executed is True
    assert set(report.sources_refreshed) == {
        "frankfurter_fx",
        "pyrfume_goodscents",
        "pubchem_molecules",
        "hf_10ml_prices",
        "hf_scento",
    }
    assert report.external_sources_status["frankfurter_fx"] == "live"
    assert report.external_sources_status["pyrfume_goodscents"] == "live"
    assert report_path.exists()


def test_scheduled_data_refresh_workflow_is_valid_yaml() -> None:
    wf_path = REPO_ROOT / ".github" / "workflows" / "data-refresh.yml"
    assert wf_path.exists(), "Missing .github/workflows/data-refresh.yml"
    parsed = yaml.safe_load(wf_path.read_text(encoding="utf-8"))
    # PyYAML parses top-level 'on:' key as boolean True in YAML 1.1
    triggers = parsed.get("on") or parsed.get(True)
    assert isinstance(triggers, dict)
    assert "schedule" in triggers and len(triggers["schedule"]) >= 2
    crons = [item["cron"] for item in triggers["schedule"]]
    assert "0 4 * * 1" in crons
    assert "0 3 1 * *" in crons
    assert "workflow_dispatch" in triggers
    assert "external-apis-refresh" in triggers["workflow_dispatch"]["inputs"]["mode"]["options"]
    assert "scheduled-data-refresh" in parsed["jobs"]
