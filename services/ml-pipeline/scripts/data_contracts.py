"""Mir'at Oud — Gold Warehouse Data Contracts & Quality Gate Validator.

Validates schema invariants, domain bounds, referential integrity, and RGPD/IP
compliance on the DuckDB Gold warehouse (`gold.*`). Designed to run both
locally after Medallion rebuilds and inside CI/CD quality gates.

Usage:
    python scripts/data_contracts.py
    python scripts/data_contracts.py --strict --output models/monitoring/data_contract_report.json
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

import duckdb
from pydantic import BaseModel, Field

SCRIPT_DIR = Path(__file__).resolve().parent
PIPELINE_ROOT = SCRIPT_DIR.parent
DEFAULT_DUCKDB_PATH = PIPELINE_ROOT / "data" / "gold" / "mirat_oud.duckdb"
DEFAULT_REPORT_PATH = PIPELINE_ROOT / "models" / "monitoring" / "data_contract_report.json"

REQUIRED_GOLD_TABLES: dict[str, int] = {
    "catalog_perfumes": 100_000,
    "similarity_corpus": 100_000,
    "ml_performance_dataset": 50_000,
    "dupe_curated_ground_truth": 150,
    "dupe_eval_ground_truth": 5_000,
    "notes_catalog": 2_000,
    "note_molecules": 80,
    "houses_metadata": 100,
}

REQUIRED_GOLD_VIEWS: tuple[str, ...] = (
    "v_best_value_dupes",
    "v_family_season_profile",
    "v_oriental_houses_summary",
    "v_top_community_dupes",
)

VALID_OLFACTORY_FAMILIES: frozenset[str] = frozenset(
    {
        "amber_oriental",
        "woody_spicy",
        "gourmand",
        "fresh_citrus",
        "floral_powdery",
    }
)

VALID_CONCENTRATION_TYPES: frozenset[str] = frozenset(
    {
        "extrait",
        "parfum",
        "elixir",
        "edp_intense",
        "edp",
        "edt",
        "edc",
        "oil_attar",
        "mist",
        "unknown",
    }
)

VALID_PRICE_CONFIDENCE: frozenset[str] = frozenset({"high", "medium", "low", "none"})

# Forbidden columns for IP compliance (no scraped third-party bottle images) & RGPD (no PII in OLAP)
FORBIDDEN_COLUMNS: frozenset[str] = frozenset(
    {
        "image_url",
        "bottle_image",
        "bottle_image_url",
        "img_url",
        "photo_url",
        "email",
        "user_email",
        "phone",
        "ip_address",
        "password",
        "password_hash",
    }
)


class ContractCheck(BaseModel):
    check_id: str
    category: Literal["schema", "volume", "uniqueness", "domain_bounds", "integrity", "compliance"]
    table: str
    passed: bool
    observed: Any
    expected: str
    severity: Literal["error", "warning"] = "error"
    message: str


class DataContractReport(BaseModel):
    contract_version: str = "1.0.0"
    evaluated_at_utc: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    duckdb_path: str
    status: Literal["PASS", "FAIL"]
    total_checks: int
    passed_checks: int
    failed_errors: int
    failed_warnings: int
    checks: list[ContractCheck]


def evaluate_data_contracts(duckdb_path: Path = DEFAULT_DUCKDB_PATH) -> DataContractReport:
    """Run all Gold data contract assertions against the DuckDB warehouse."""
    if not duckdb_path.exists():
        raise FileNotFoundError(f"DuckDB Gold warehouse not found at {duckdb_path}")

    checks: list[ContractCheck] = []
    con = duckdb.connect(str(duckdb_path), read_only=True)
    try:
        # 1. Presence of required tables & views
        existing_objects = {
            (row[0], row[1])
            for row in con.execute(
                "SELECT table_name, table_type FROM information_schema.tables WHERE table_schema = 'gold'"
            ).fetchall()
        }
        existing_tables = {name for name, ttype in existing_objects if ttype == "BASE TABLE"}
        existing_views = {name for name, ttype in existing_objects if ttype == "VIEW"}

        missing_tables = sorted(set(REQUIRED_GOLD_TABLES) - existing_tables)
        checks.append(
            ContractCheck(
                check_id="schema_required_tables",
                category="schema",
                table="gold.*",
                passed=len(missing_tables) == 0,
                observed=sorted(existing_tables),
                expected=f"All required tables present: {sorted(REQUIRED_GOLD_TABLES)}",
                message="All 8 Gold base tables exist." if not missing_tables else f"Missing tables: {missing_tables}",
            )
        )

        missing_views = sorted(set(REQUIRED_GOLD_VIEWS) - existing_views)
        checks.append(
            ContractCheck(
                check_id="schema_required_views",
                category="schema",
                table="gold.*",
                passed=len(missing_views) == 0,
                observed=sorted(existing_views),
                expected=f"All required views present: {list(REQUIRED_GOLD_VIEWS)}",
                message="All 4 Gold analytical views exist." if not missing_views else f"Missing views: {missing_views}",
            )
        )

        # 2. Compliance check: zero forbidden IP/PII columns across all Gold tables
        forbidden_hits: list[str] = []
        for tbl in sorted(existing_tables):
            cols = {row[0].lower() for row in con.execute(f"DESCRIBE gold.{tbl}").fetchall()}
            bad = sorted(cols & FORBIDDEN_COLUMNS)
            for c in bad:
                forbidden_hits.append(f"gold.{tbl}.{c}")
        checks.append(
            ContractCheck(
                check_id="compliance_no_pii_or_scraped_images",
                category="compliance",
                table="gold.*",
                passed=len(forbidden_hits) == 0,
                observed=forbidden_hits,
                expected="0 forbidden image or PII columns",
                message=(
                    "Zero forbidden scraped-image or PII columns detected across Gold tables."
                    if not forbidden_hits
                    else f"Forbidden columns found: {forbidden_hits}"
                ),
            )
        )

        # 3. Row-count volume floors
        for tbl, min_rows in REQUIRED_GOLD_TABLES.items():
            if tbl not in existing_tables:
                continue
            row_count = int(con.execute(f"SELECT COUNT(*) FROM gold.{tbl}").fetchone()[0])
            checks.append(
                ContractCheck(
                    check_id=f"volume_{tbl}",
                    category="volume",
                    table=f"gold.{tbl}",
                    passed=row_count >= min_rows,
                    observed=row_count,
                    expected=f">= {min_rows}",
                    message=f"gold.{tbl} has {row_count:,} rows (floor: {min_rows:,}).",
                )
            )

        # 4. Primary key uniqueness & non-null invariants
        pk_specs = [
            ("catalog_perfumes", "perfume_id"),
            ("similarity_corpus", "perfume_id"),
            ("ml_performance_dataset", "perfume_id"),
            ("dupe_curated_ground_truth", "pair_id"),
            ("notes_catalog", "note_name"),
        ]
        for tbl, pk in pk_specs:
            if tbl not in existing_tables:
                continue
            total, distinct_cnt, null_cnt = con.execute(
                f"SELECT COUNT(*), COUNT(DISTINCT {pk}), SUM(CASE WHEN {pk} IS NULL OR TRIM(CAST({pk} AS VARCHAR)) = '' THEN 1 ELSE 0 END) FROM gold.{tbl}"
            ).fetchone()
            passed = (total == distinct_cnt) and (int(null_cnt or 0) == 0)
            checks.append(
                ContractCheck(
                    check_id=f"pk_unique_non_null_{tbl}",
                    category="uniqueness",
                    table=f"gold.{tbl}",
                    passed=passed,
                    observed={"total": int(total), "distinct": int(distinct_cnt), "null_or_blank": int(null_cnt or 0)},
                    expected="total == distinct and null_or_blank == 0",
                    message=(
                        f"{pk} is unique and non-null in gold.{tbl}."
                        if passed
                        else f"PK violation on {pk} in gold.{tbl}: total={total}, distinct={distinct_cnt}, nulls={null_cnt}"
                    ),
                )
            )

        # 5. Domain bounds on catalog_perfumes
        if "catalog_perfumes" in existing_tables:
            cat_cols = {row[0].lower() for row in con.execute("DESCRIBE gold.catalog_perfumes").fetchall()}
            req_cat_cols = {
                "olfactory_family",
                "concentration_type",
                "longevity_score",
                "sillage_score",
                "rating_score",
                "price_per_100ml_eur",
                "price_confidence",
                "is_oriental_house",
            }
            missing_cat_cols = sorted(req_cat_cols - cat_cols)
            if missing_cat_cols:
                checks.append(
                    ContractCheck(
                        check_id="schema_catalog_perfumes_required_columns",
                        category="schema",
                        table="gold.catalog_perfumes",
                        passed=False,
                        observed=sorted(cat_cols),
                        expected=f"Contains columns {sorted(req_cat_cols)}",
                        message=f"Missing required columns in gold.catalog_perfumes: {missing_cat_cols}",
                    )
                )
            else:
                # Olfactory families enum
                obs_families = {
                    row[0]
                    for row in con.execute("SELECT DISTINCT olfactory_family FROM gold.catalog_perfumes").fetchall()
                }
                invalid_families = sorted(f for f in obs_families if f not in VALID_OLFACTORY_FAMILIES)
                checks.append(
                    ContractCheck(
                        check_id="domain_olfactory_family_enum",
                        category="domain_bounds",
                        table="gold.catalog_perfumes",
                        passed=len(invalid_families) == 0,
                        observed=sorted(str(f) for f in obs_families),
                        expected=f"Subset of {sorted(VALID_OLFACTORY_FAMILIES)}",
                        message="All olfactory families match canonical 5-family enum."
                        if not invalid_families
                        else f"Unexpected olfactory_family values: {invalid_families}",
                    )
                )

                # Concentration types enum
                obs_conc = {
                    row[0]
                    for row in con.execute("SELECT DISTINCT concentration_type FROM gold.catalog_perfumes").fetchall()
                }
                invalid_conc = sorted(c for c in obs_conc if c not in VALID_CONCENTRATION_TYPES)
                checks.append(
                    ContractCheck(
                        check_id="domain_concentration_type_enum",
                        category="domain_bounds",
                        table="gold.catalog_perfumes",
                        passed=len(invalid_conc) == 0,
                        observed=sorted(str(c) for c in obs_conc),
                        expected=f"Subset of {sorted(VALID_CONCENTRATION_TYPES)}",
                        message="All concentration_type values match canonical enum."
                        if not invalid_conc
                        else f"Unexpected concentration_type values: {invalid_conc}",
                    )
                )

                # Numerical bounds
                bounds_sql = """
                    SELECT
                        SUM(CASE WHEN longevity_score IS NOT NULL AND (longevity_score < 1.0 OR longevity_score > 5.0) THEN 1 ELSE 0 END) AS bad_longevity,
                        SUM(CASE WHEN sillage_score IS NOT NULL AND (sillage_score < 1.0 OR sillage_score > 4.0) THEN 1 ELSE 0 END) AS bad_sillage,
                        SUM(CASE WHEN rating_score IS NOT NULL AND (rating_score < 0.0 OR rating_score > 5.0) THEN 1 ELSE 0 END) AS bad_rating,
                        SUM(CASE WHEN price_per_100ml_eur IS NOT NULL AND (price_per_100ml_eur < 5.0 OR price_per_100ml_eur > 1500.0) THEN 1 ELSE 0 END) AS bad_price,
                        SUM(CASE WHEN price_confidence IS NOT NULL AND price_confidence NOT IN ('high', 'medium', 'low', 'none') THEN 1 ELSE 0 END) AS bad_price_conf
                    FROM gold.catalog_perfumes
                """
                b_lon, b_sil, b_rat, b_pri, b_conf = [int(v or 0) for v in con.execute(bounds_sql).fetchone()]
                bound_violations = {
                    "longevity_out_of_1_5": b_lon,
                    "sillage_out_of_1_4": b_sil,
                    "rating_out_of_0_5": b_rat,
                    "price_100ml_out_of_5_1500": b_pri,
                    "invalid_price_confidence": b_conf,
                }
                total_violations = sum(bound_violations.values())
                checks.append(
                    ContractCheck(
                        check_id="domain_numeric_score_and_price_bounds",
                        category="domain_bounds",
                        table="gold.catalog_perfumes",
                        passed=total_violations == 0,
                        observed=bound_violations,
                        expected="All violations == 0",
                        message=(
                            "All longevity [1,5], sillage [1,4], rating [0,5], and price [5,1500 EUR] values are in-bounds."
                            if total_violations == 0
                            else f"Found {total_violations} out-of-bounds records: {bound_violations}"
                        ),
                    )
                )

                # Oriental houses coverage
                oriental_cnt = int(
                    con.execute("SELECT COUNT(*) FROM gold.catalog_perfumes WHERE is_oriental_house = TRUE").fetchone()[0]
                )
                checks.append(
                    ContractCheck(
                        check_id="volume_oriental_houses_coverage",
                        category="volume",
                        table="gold.catalog_perfumes",
                        passed=oriental_cnt >= 5_000,
                        observed=oriental_cnt,
                        expected=">= 5,000 Oriental house perfumes",
                        message=f"Catalog contains {oriental_cnt:,} perfumes from Oriental houses.",
                    )
                )

        # 6. Seasonality probability simplex check on ml_performance_dataset
        if "ml_performance_dataset" in existing_tables:
            bad_season_sum = int(
                con.execute(
                    """
                    SELECT COUNT(*)
                    FROM gold.ml_performance_dataset
                    WHERE is_valid_season_target = TRUE
                      AND ABS(
                          COALESCE(season_winter_pct, 0)
                        + COALESCE(season_spring_pct, 0)
                        + COALESCE(season_summer_pct, 0)
                        + COALESCE(season_autumn_pct, 0)
                        - 1.0
                      ) > 0.05
                    """
                ).fetchone()[0]
            )
            checks.append(
                ContractCheck(
                    check_id="domain_seasonality_simplex_sum",
                    category="domain_bounds",
                    table="gold.ml_performance_dataset",
                    passed=bad_season_sum == 0,
                    observed=bad_season_sum,
                    expected="0 rows with |sum(seasons) - 1.0| > 0.05",
                    message=(
                        "All valid seasonality target vectors sum to 1.0 (±0.05)."
                        if bad_season_sum == 0
                        else f"{bad_season_sum} rows violate seasonality probability simplex."
                    ),
                )
            )

        # 7. Referential integrity on curated Oriental dupe ground truth
        if "dupe_curated_ground_truth" in existing_tables and "catalog_perfumes" in existing_tables:
            unresolved_refs, unresolved_dupes, non_oriental_dupes = [
                int(v or 0)
                for v in con.execute(
                    """
                    SELECT
                        SUM(CASE WHEN c_ref.perfume_id IS NULL THEN 1 ELSE 0 END) AS unresolved_refs,
                        SUM(CASE WHEN c_dup.perfume_id IS NULL THEN 1 ELSE 0 END) AS unresolved_dupes,
                        SUM(CASE WHEN g.dupe_is_oriental IS DISTINCT FROM TRUE THEN 1 ELSE 0 END) AS non_oriental_dupes
                    FROM gold.dupe_curated_ground_truth g
                    LEFT JOIN gold.catalog_perfumes c_ref ON g.reference_perfume_id = c_ref.perfume_id
                    LEFT JOIN gold.catalog_perfumes c_dup ON g.dupe_perfume_id = c_dup.perfume_id
                    """
                ).fetchone()
            ]
            integrity_ok = (unresolved_refs == 0) and (unresolved_dupes == 0) and (non_oriental_dupes == 0)
            checks.append(
                ContractCheck(
                    check_id="integrity_curated_ground_truth_fk",
                    category="integrity",
                    table="gold.dupe_curated_ground_truth",
                    passed=integrity_ok,
                    observed={
                        "unresolved_references": unresolved_refs,
                        "unresolved_dupes": unresolved_dupes,
                        "non_oriental_dupes": non_oriental_dupes,
                    },
                    expected="100% resolved FKs & all dupes flagged Oriental",
                    message=(
                        "100% of curated Oriental dupe pairs resolve cleanly to gold.catalog_perfumes."
                        if integrity_ok
                        else "Referential integrity failure on gold.dupe_curated_ground_truth."
                    ),
                )
            )

        # 8. Brick 4: PubChem molecular bounds & canonical mention coverage
        if "note_molecules" in existing_tables:
            bad_mol = int(
                con.execute(
                    """
                    SELECT COUNT(*)
                    FROM gold.note_molecules
                    WHERE pubchem_cid IS NULL OR pubchem_cid <= 0
                       OR molecular_weight IS NULL OR molecular_weight < 50 OR molecular_weight > 1000
                    """
                ).fetchone()[0]
            )
            checks.append(
                ContractCheck(
                    check_id="domain_pubchem_molecular_bounds",
                    category="domain_bounds",
                    table="gold.note_molecules",
                    passed=bad_mol == 0,
                    observed=bad_mol,
                    expected="0 molecules with invalid PubChem CID or MW outside [50, 1000] g/mol",
                    message=(
                        "All PubChem reference aroma molecules have valid CIDs and MW in [50, 1000] g/mol."
                        if bad_mol == 0
                        else f"{bad_mol} rows violate PubChem molecular weight or CID bounds."
                    ),
                )
            )

        if "notes_catalog" in existing_tables:
            cov_row = con.execute(
                """
                SELECT
                    SUM(CASE WHEN is_taxonomy_mapped THEN perfume_count ELSE 0 END) * 100.0
                    / NULLIF(SUM(perfume_count), 0)
                FROM gold.notes_catalog
                """
            ).fetchone()
            cov_pct = round(float(cov_row[0] or 0.0), 2)
            checks.append(
                ContractCheck(
                    check_id="taxonomy_mention_coverage",
                    category="integrity",
                    table="gold.notes_catalog",
                    passed=cov_pct >= 98.5,
                    observed=cov_pct,
                    expected=">= 98.5% of catalog note mentions mapped to canonical taxonomy v3",
                    message=f"Canonical taxonomy v3 covers {cov_pct:.2f}% of all perfume note mentions.",
                )
            )
    finally:
        con.close()

    failed_errors = sum(1 for c in checks if not c.passed and c.severity == "error")
    failed_warnings = sum(1 for c in checks if not c.passed and c.severity == "warning")
    passed_checks = sum(1 for c in checks if c.passed)
    return DataContractReport(
        duckdb_path=str(duckdb_path),
        status="PASS" if failed_errors == 0 else "FAIL",
        total_checks=len(checks),
        passed_checks=passed_checks,
        failed_errors=failed_errors,
        failed_warnings=failed_warnings,
        checks=checks,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate Mir'at Oud Gold DuckDB Data Contracts.")
    parser.add_argument("--duckdb", type=Path, default=DEFAULT_DUCKDB_PATH)
    parser.add_argument("--output", type=Path, default=DEFAULT_REPORT_PATH)
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Return non-zero exit code if any error-level contract fails.",
    )
    args = parser.parse_args()

    report = evaluate_data_contracts(args.duckdb)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(report.model_dump_json(indent=2), encoding="utf-8")

    print(
        f"[Data Contracts] Status={report.status} "
        f"({report.passed_checks}/{report.total_checks} passed, "
        f"errors={report.failed_errors}, warnings={report.failed_warnings})"
    )
    for chk in report.checks:
        icon = "PASS" if chk.passed else chk.severity.upper()
        print(f"  [{icon}] {chk.check_id}: {chk.message}")
    print(f"  Report written to: {args.output}")

    if args.strict and report.status != "PASS":
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
