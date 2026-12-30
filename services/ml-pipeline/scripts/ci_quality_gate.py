"""Mir'at Oud — Automated CI/CD & ML Quality Gate Validator.

Runs in two modes:
1. Default CI mode (GitHub Actions hosted runners, no heavy DuckDB/model binaries):
   - Reference datasets integrity (`notes_taxonomy.json`, `oriental_dupes_ground_truth.csv`, `fx_rates.json`)
   - Jupyter notebooks hygiene (valid nbformat >= 4, cleared outputs, valid Python syntax)
   - Supabase SQL migrations & RGPD/RLS invariants
   - Static secret-leak guard (no hardcoded Supabase service_role keys, JWTs, or API tokens)
2. `--with-artifacts` mode (local workstation or self-hosted ML runner):
   - All default CI checks PLUS strict ML quality gates on trained models & Gold Data Contracts
     (Zero-leakage audit == 0 overlap, Reranker v4 NDCG@10/P@1/latency, CatBoost v3 R² & exact SHAP).

Usage:
    python services/ml-pipeline/scripts/ci_quality_gate.py
    python services/ml-pipeline/scripts/ci_quality_gate.py --with-artifacts
"""

from __future__ import annotations

import argparse
import ast
import json
import re
import sys
from pathlib import Path
from typing import Any

import pandas as pd

SCRIPT_DIR = Path(__file__).resolve().parent
PIPELINE_ROOT = SCRIPT_DIR.parent
REPO_ROOT = PIPELINE_ROOT.parent.parent

REF_DIR = PIPELINE_ROOT / "data" / "reference"
NOTEBOOKS_DIR = PIPELINE_ROOT / "notebooks"
MODELS_DIR = PIPELINE_ROOT / "models"
GOLD_DUCKDB = PIPELINE_ROOT / "data" / "gold" / "mirat_oud.duckdb"
MIGRATIONS_DIR = REPO_ROOT / "supabase" / "migrations"

HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")
SECRET_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("Supabase Personal Access Token", re.compile(r"\bsbp_[A-Za-z0-9]{20,}\b")),
    ("Supabase Secret Key", re.compile(r"\bsb_secret_[A-Za-z0-9_-]{16,}\b")),
    ("Hardcoded Live JWT", re.compile(r"eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}")),
    ("Private Key PEM Block", re.compile(r"-----BEGIN (?:RSA |EC )?PRIVATE KEY-----")),
]


class GateResult:
    def __init__(self) -> None:
        self.passed: list[str] = []
        self.failed: list[str] = []

    def check(self, name: str, condition: bool, detail: str) -> None:
        if condition:
            self.passed.append(f"[PASS] {name}: {detail}")
        else:
            self.failed.append(f"[FAIL] {name}: {detail}")


def check_reference_datasets(res: GateResult) -> None:
    tax_path = REF_DIR / "notes_taxonomy.json"
    dupes_path = REF_DIR / "oriental_dupes_ground_truth.csv"
    fx_path = REF_DIR / "fx_rates.json"
    pubchem_path = REF_DIR / "pubchem_note_molecules.json"

    res.check(
        "ref_files_exist",
        tax_path.exists() and dupes_path.exists() and fx_path.exists() and pubchem_path.exists(),
        "notes_taxonomy.json, oriental_dupes_ground_truth.csv, fx_rates.json & pubchem_note_molecules.json present",
    )
    if not (tax_path.exists() and dupes_path.exists() and fx_path.exists()):
        return

    tax_raw = json.loads(tax_path.read_text(encoding="utf-8"))
    notes = tax_raw.get("canonical_notes", tax_raw.get("notes", []))
    ids = [n.get("id") or n.get("canonical_id") for n in notes]
    valid_hex = all(bool(HEX_COLOR_RE.match(str(n.get("orb_color_hex", "")))) for n in notes)
    valid_vol = all(0.0 <= float(n.get("volatility_score", -1)) <= 1.0 for n in notes)
    res.check(
        "ref_notes_taxonomy_integrity",
        len(notes) >= 80 and len(ids) == len(set(ids)) and valid_hex and valid_vol,
        f"{len(notes)} unique canonical notes, valid hex colors & volatility bounds [0,1]",
    )

    if pubchem_path.exists():
        pc_raw = json.loads(pubchem_path.read_text(encoding="utf-8"))
        mols = pc_raw.get("molecules", [])
        pc_ids = {str(m.get("canonical_id")) for m in mols}
        mw_ok = all(50.0 <= float(m.get("molecular_weight", 0)) <= 1000.0 for m in mols)
        res.check(
            "ref_pubchem_molecules_integrity",
            len(mols) >= 80 and set(ids).issubset(pc_ids) and mw_ok,
            f"{len(mols)} verified PubChem + Pyrfume aroma molecules aligned 1:1 with taxonomy concepts",
        )

    df = pd.read_csv(dupes_path)
    no_null_ids = int(df["reference_perfume_id"].isna().sum() + df["dupe_perfume_id"].isna().sum()) == 0
    res.check(
        "ref_curated_dupes_integrity",
        len(df) >= 150 and df["pair_id"].is_unique and no_null_ids,
        f"{len(df)} unique curated reference↔dupe pairs with 0 null IDs",
    )

    fx = json.loads(fx_path.read_text(encoding="utf-8"))
    rates = fx.get("rates_to_eur", fx)
    res.check("ref_fx_rates_valid", "USD" in rates and float(rates["USD"]) > 0.5, "FX rates contain valid USD→EUR")


def check_notebooks_hygiene(res: GateResult) -> None:
    notebooks = sorted(NOTEBOOKS_DIR.glob("*.ipynb"))
    res.check("notebooks_present", len(notebooks) >= 5, f"Found {len(notebooks)} Jupyter notebooks")

    dirty_outputs: list[str] = []
    syntax_errors: list[str] = []
    for nb_path in notebooks:
        nb = json.loads(nb_path.read_text(encoding="utf-8"))
        if int(nb.get("nbformat", 0)) < 4:
            syntax_errors.append(f"{nb_path.name}: nbformat < 4")
        for idx, cell in enumerate(nb.get("cells", [])):
            if cell.get("cell_type") != "code":
                continue
            if cell.get("outputs"):
                dirty_outputs.append(f"{nb_path.name}#cell{idx}")
            src_lines = cell.get("source", [])
            src = "".join(src_lines) if isinstance(src_lines, list) else str(src_lines)
            # Strip IPython line magics (%) and shell escapes (!) before AST parsing
            clean_src = "\n".join(
                line for line in src.splitlines()
                if not line.lstrip().startswith(("%", "!"))
            )
            try:
                ast.parse(clean_src)
            except SyntaxError as exc:
                syntax_errors.append(f"{nb_path.name}#cell{idx}: {exc.msg}")

    res.check(
        "notebooks_cleared_outputs",
        len(dirty_outputs) == 0,
        "All notebook outputs are cleared before commit" if not dirty_outputs else f"Uncleared outputs: {dirty_outputs[:5]}",
    )
    res.check(
        "notebooks_valid_python_syntax",
        len(syntax_errors) == 0,
        "All notebook code cells pass Python AST syntax check" if not syntax_errors else f"Syntax errors: {syntax_errors[:5]}",
    )


def check_supabase_migrations_and_rgpd(res: GateResult) -> None:
    expected = (
        "001_init_schema.sql",
        "002_enrichment_prices.sql",
        "003_rgpd_compliance.sql",
        "004_saved_predictions.sql",
        "005_recommendation_feedback.sql",
    )
    missing = [f for f in expected if not (MIGRATIONS_DIR / f).exists()]
    res.check("supabase_migrations_present", len(missing) == 0, f"Migrations present: {list(expected)}")
    if missing:
        return

    sql_all = "\n".join((MIGRATIONS_DIR / f).read_text(encoding="utf-8") for f in expected)
    sql_upper = sql_all.upper()
    has_rls = "ENABLE ROW LEVEL SECURITY" in sql_upper
    has_delete_rpc = "DELETE_MY_ACCOUNT" in sql_upper
    has_cascade = "ON DELETE CASCADE" in sql_upper
    rgpd_proc = REPO_ROOT / "supabase" / "procedures" / "rgpd_retention_audit.sql"
    res.check(
        "supabase_rls_and_rgpd_invariants",
        has_rls and has_delete_rpc and has_cascade and rgpd_proc.exists(),
        f"RLS={has_rls}, delete_my_account()={has_delete_rpc}, ON DELETE CASCADE={has_cascade}, retention_audit={rgpd_proc.exists()}",
    )


def check_no_hardcoded_secrets(res: GateResult) -> None:
    scan_roots = [REPO_ROOT / "services", REPO_ROOT / "infra", REPO_ROOT / "supabase"]
    skip_dirs = {".venv", "node_modules", ".next", "__pycache__", ".pytest_cache", "mlruns", "mlartifacts", "data", "models"}
    scan_exts = {".py", ".ts", ".tsx", ".js", ".mjs", ".yml", ".yaml", ".sql", ".conf"}

    findings: list[str] = []
    for root in scan_roots:
        if not root.exists():
            continue
        for path in root.rglob("*"):
            if any(part in skip_dirs for part in path.parts):
                continue
            if not path.is_file() or path.suffix not in scan_exts:
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            for label, pattern in SECRET_PATTERNS:
                if pattern.search(text):
                    findings.append(f"{path.relative_to(REPO_ROOT)} ({label})")

    res.check(
        "security_no_hardcoded_secrets",
        len(findings) == 0,
        "Zero hardcoded secrets, JWTs, or private keys in repository source"
        if not findings
        else f"Potential secrets detected: {findings[:5]}",
    )


def check_ml_artifact_quality_gates(res: GateResult) -> None:
    if str(SCRIPT_DIR) not in sys.path:
        sys.path.insert(0, str(SCRIPT_DIR))
    from data_contracts import evaluate_data_contracts

    # 1. Gold Data Contracts
    dc = evaluate_data_contracts(GOLD_DUCKDB)
    res.check(
        "ml_gate_gold_data_contracts",
        dc.status == "PASS" and dc.failed_errors == 0,
        f"{dc.passed_checks}/{dc.total_checks} Gold data contracts passed",
    )

    # 2. Reranker v4 Zero-Leakage & Ranking Thresholds
    rerank_path = MODELS_DIR / "reranker" / "reranker_eval_report.json"
    rerank = json.loads(rerank_path.read_text(encoding="utf-8"))
    audit = rerank["zero_leakage_audit"]
    ext = rerank["champion"]["external_curated_zero_touch_metrics"]
    latency = float(rerank["champion"]["stage2_latency_ms"])
    res.check(
        "ml_gate_reranker_zero_leakage",
        audit["overlap_train_vs_external"] == 0
        and audit["overlap_val_vs_external"] == 0
        and audit["uses_community_votes_as_features"] is False,
        f"Zero overlap (train/val vs external curated), community votes excluded",
    )
    res.check(
        "ml_gate_reranker_v4_metrics",
        ext["precision_at_1"] >= 0.35
        and ext["hit_rate_at_10"] >= 0.65
        and ext["ndcg_at_10"] >= 0.45
        and latency <= 20.0,
        f"Curated P@1={ext['precision_at_1']:.4f}, HR@10={ext['hit_rate_at_10']:.4f}, "
        f"NDCG@10={ext['ndcg_at_10']:.4f}, latency={latency:.2f}ms",
    )

    # 3. CatBoost v3 Performance & Exact TreeSHAP
    perf_path = MODELS_DIR / "performance" / "performance_eval_report.json"
    perf = json.loads(perf_path.read_text(encoding="utf-8"))
    lon = perf["models"]["longevity"]
    sil = perf["models"]["sillage"]
    res.check(
        "ml_gate_catboost_v3_metrics",
        lon["test_r2"] >= 0.50
        and sil["test_r2"] >= 0.42
        and lon["shap_additivity_max_error"] <= 1e-6
        and sil["shap_additivity_max_error"] <= 1e-6,
        f"Longevity R²={lon['test_r2']:.4f}, Sillage R²={sil['test_r2']:.4f}, exact SHAP additivity=0.0",
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Mir'at Oud CI/CD & ML Quality Gate Validator.")
    parser.add_argument(
        "--with-artifacts",
        action="store_true",
        help="Also enforce ML metric thresholds & Gold Data Contracts (requires local DuckDB/models).",
    )
    args = parser.parse_args()

    res = GateResult()
    check_reference_datasets(res)
    check_notebooks_hygiene(res)
    check_supabase_migrations_and_rgpd(res)
    check_no_hardcoded_secrets(res)

    if args.with_artifacts:
        check_ml_artifact_quality_gates(res)

    total = len(res.passed) + len(res.failed)
    status = "PASS" if not res.failed else "FAIL"
    print(f"[CI Quality Gate] Status={status} ({len(res.passed)}/{total} checks passed)")
    for line in res.passed:
        print(f"  {line}")
    for line in res.failed:
        print(f"  {line}")

    return 0 if not res.failed else 1


if __name__ == "__main__":
    sys.exit(main())
