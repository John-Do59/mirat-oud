"""Step 1 (Bronze Layer): Convert immutable Raw Kaggle files into typed Parquet.

Reads:
  - data/raw/perfumes.csv                                (Primary: ledecanteur)
  - data/raw/perfumes.jsonl                              (Community `reminds_me_of` edges)
  - data/raw/fragrantica_olga/{fra_cleaned,fra_perfumes}.csv   (Optional Brick 1 enrichment)
  - data/raw/ecommerce_prices/*.csv                      (Optional Brick 2 pricing)

Writes:
  - data/bronze/perfumes.parquet
  - data/bronze/similar_edges.parquet
  - data/bronze/perfumes_olga.parquet                    (when Olga raw files exist)
  - data/bronze/ecommerce_listings.parquet               (when e-commerce CSVs exist)
  - data/bronze/bronze_metadata.json
"""

from __future__ import annotations

import argparse
import ast
import json
import logging
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import unquote

import pandas as pd

from config import BRONZE_DATA_DIR, RAW_DATA_DIR, RAW_ECOMMERCE_DIR, RAW_OLGA_DIR

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.build_bronze")

# Explicitly exclude any copyrighted image URL columns (IP compliance rule)
FORBIDDEN_IMAGE_COLUMNS = {"picture", "thumbnail", "image", "image_url"}

_FRAGRANTICA_URL_RE = re.compile(
    r"/perfume/([^/]+)/([^/]+)-(\d+)\.html",
    re.IGNORECASE,
)
_DESC_YEAR_RE = re.compile(r"was launched in\s+(\d{4})", re.IGNORECASE)
_DESC_TOP_RE = re.compile(r"Top notes?\s+(?:are|is)\s+([^;.]+)", re.IGNORECASE)
_DESC_MID_RE = re.compile(r"middle notes?\s+(?:are|is)\s+([^;.]+)", re.IGNORECASE)
_DESC_BASE_RE = re.compile(r"base notes?\s+(?:are|is)\s+([^;.]+)", re.IGNORECASE)


def _extract_id_and_names_from_url(url: object) -> tuple[int | None, str, str]:
    """Parse Fragrantica numeric perfume ID, brand slug, and name slug from URL."""
    if not isinstance(url, str) or not url.strip():
        return None, "", ""
    match = _FRAGRANTICA_URL_RE.search(url)
    if not match:
        return None, "", ""
    brand_raw = unquote(match.group(1)).replace("-", " ").strip()
    name_raw = unquote(match.group(2)).replace("-", " ").strip()
    try:
        pid = int(match.group(3))
    except ValueError:
        pid = None
    return pid, brand_raw, name_raw


def _parse_comma_notes(raw: object) -> list[str]:
    if not isinstance(raw, str) or not raw.strip():
        return []
    parts = [p.strip() for p in raw.split(",")]
    return [p for p in parts if p and p.lower() not in {"none", "nan", "unknown"}]


def _parse_sentence_notes(fragment: str) -> list[str]:
    """Parse 'Lemon, Mandarin Orange, Cardamom and Pink Pepper' -> list[str]."""
    if not fragment:
        return []
    cleaned = re.sub(r"\s+and\s+", ", ", fragment.strip(), flags=re.IGNORECASE)
    return _parse_comma_notes(cleaned)


def _parse_py_list_str(raw: object) -> list[str]:
    if not isinstance(raw, str) or not raw.strip():
        return []
    text = raw.strip()
    if text.startswith("[") and text.endswith("]"):
        try:
            parsed = ast.literal_eval(text)
            if isinstance(parsed, list):
                return [str(x).strip() for x in parsed if str(x).strip()]
        except (ValueError, SyntaxError):
            pass
    return _parse_comma_notes(text)


def _parse_european_float(raw: object) -> float | None:
    if raw is None or (isinstance(raw, float) and pd.isna(raw)):
        return None
    text = str(raw).strip().replace(",", ".")
    if not text:
        return None
    try:
        return float(text)
    except ValueError:
        return None


def _parse_int_clean(raw: object) -> int | None:
    if raw is None or (isinstance(raw, float) and pd.isna(raw)):
        return None
    text = str(raw).strip().replace(",", "").replace(" ", "")
    if not text:
        return None
    try:
        return int(float(text))
    except ValueError:
        return None


def _notes_to_pipe(notes: list[str]) -> str:
    return "|".join(f"{n}:0" for n in dict.fromkeys(notes) if n)


def _accords_to_pipe(accords: list[str]) -> str:
    """Assign descending synthetic weights (100 -> 30) to ordered main accords."""
    cleaned = [a.strip().lower() for a in accords if isinstance(a, str) and a.strip() and a.strip().lower() != "nan"]
    cleaned = list(dict.fromkeys(cleaned))
    if not cleaned:
        return ""
    step = max(5.0, min(15.0, 65.0 / max(1, len(cleaned) - 1))) if len(cleaned) > 1 else 0.0
    pairs = []
    for idx, acc in enumerate(cleaned):
        weight = max(25.0, round(100.0 - idx * step, 1))
        pairs.append(f"{acc}:{weight}")
    return "|".join(pairs)


def build_bronze_perfumes(
    raw_dir: Path = RAW_DATA_DIR,
    bronze_dir: Path = BRONZE_DATA_DIR,
    ingested_at: str | None = None,
) -> tuple[Path, int]:
    """Ingest raw perfumes.csv 1:1 into typed Parquet with ingestion metadata."""
    csv_path = raw_dir / "perfumes.csv"
    if not csv_path.exists():
        raise FileNotFoundError(f"Raw CSV not found: {csv_path}")

    ingested_at = ingested_at or datetime.now(timezone.utc).isoformat()
    logger.info("Reading raw CSV from %s ...", csv_path)
    df = pd.read_csv(csv_path, low_memory=False)

    # Enforce IP safeguard: never carry copyrighted bottle image URLs
    dropped_img_cols = [c for c in df.columns if c.lower() in FORBIDDEN_IMAGE_COLUMNS]
    if dropped_img_cols:
        logger.warning("Dropping forbidden image URL columns: %s", dropped_img_cols)
        df = df.drop(columns=dropped_img_cols)

    # Basic technical typing without altering raw values
    df["id"] = pd.to_numeric(df["id"], errors="coerce").astype("Int64")
    if "year" in df.columns:
        df["year"] = pd.to_numeric(df["year"], errors="coerce").astype("Int64")

    # Technical deduplication on exact ID (keep first)
    initial_rows = len(df)
    df = df.dropna(subset=["id"]).drop_duplicates(subset=["id"], keep="first").reset_index(drop=True)
    if len(df) != initial_rows:
        logger.info("Technical dedup removed %d rows.", initial_rows - len(df))

    df["_source_file"] = csv_path.name
    df["_ingested_at_utc"] = ingested_at

    bronze_dir.mkdir(parents=True, exist_ok=True)
    out_path = bronze_dir / "perfumes.parquet"
    df.to_parquet(out_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Bronze perfumes: %d rows, %d cols -> %s (%.2f MB)",
        len(df),
        df.shape[1],
        out_path,
        out_path.stat().st_size / 1e6,
    )
    return out_path, len(df)


def build_bronze_similar_edges(
    raw_dir: Path = RAW_DATA_DIR,
    bronze_dir: Path = BRONZE_DATA_DIR,
    ingested_at: str | None = None,
) -> tuple[Path | None, int]:
    """Extract `similar.reminds_me_of` community edges from raw perfumes.jsonl."""
    jsonl_path = raw_dir / "perfumes.jsonl"
    if not jsonl_path.exists():
        logger.warning("Raw JSONL not found (%s); skipping similar_edges extraction.", jsonl_path)
        return None, 0

    ingested_at = ingested_at or datetime.now(timezone.utc).isoformat()
    logger.info("Streaming community similarity edges from %s ...", jsonl_path)

    source_ids: list[int] = []
    target_ids: list[int] = []
    target_slugs: list[str] = []
    up_votes: list[int] = []
    down_votes: list[int] = []

    with jsonl_path.open("r", encoding="utf-8") as handle:
        for line in handle:
            if not line.strip():
                continue
            rec = json.loads(line)
            src_id = rec.get("id")
            if src_id is None:
                continue
            reminds = (rec.get("similar") or {}).get("reminds_me_of") or []
            for item in reminds:
                tgt_id = item.get("id")
                if tgt_id is None:
                    continue
                source_ids.append(int(src_id))
                target_ids.append(int(tgt_id))
                target_slugs.append(str(item.get("slug") or ""))
                up_votes.append(int(item.get("up_votes") or 0))
                down_votes.append(int(item.get("down_votes") or 0))

    edges_df = pd.DataFrame(
        {
            "source_id": pd.Series(source_ids, dtype="int64"),
            "target_id": pd.Series(target_ids, dtype="int64"),
            "target_slug": pd.Series(target_slugs, dtype="string"),
            "up_votes": pd.Series(up_votes, dtype="int64"),
            "down_votes": pd.Series(down_votes, dtype="int64"),
            "_source_file": jsonl_path.name,
            "_ingested_at_utc": ingested_at,
        }
    )

    bronze_dir.mkdir(parents=True, exist_ok=True)
    out_path = bronze_dir / "similar_edges.parquet"
    edges_df.to_parquet(out_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Bronze similar_edges: %d edges -> %s (%.2f MB)",
        len(edges_df),
        out_path,
        out_path.stat().st_size / 1e6,
    )
    return out_path, len(edges_df)


def build_bronze_olga(
    raw_olga_dir: Path = RAW_OLGA_DIR,
    bronze_dir: Path = BRONZE_DATA_DIR,
    ingested_at: str | None = None,
) -> tuple[Path | None, int]:
    """Ingest optional Brick 1 supplementary dataset (olgagmiufana1/fragrantica)."""
    cleaned_csv = raw_olga_dir / "fra_cleaned.csv"
    perfumes_csv = raw_olga_dir / "fra_perfumes.csv"
    if not cleaned_csv.exists() and not perfumes_csv.exists():
        logger.info("No Olga Fragrantica CSVs found in %s; skipping Brick 1 Bronze.", raw_olga_dir)
        return None, 0

    ingested_at = ingested_at or datetime.now(timezone.utc).isoformat()
    merged_by_id: dict[int, dict[str, Any]] = {}

    # 1. Read fra_perfumes.csv first (broader coverage: ~70k rows, rich descriptions & up to 10 accords)
    if perfumes_csv.exists():
        logger.info("Reading Olga fra_perfumes.csv from %s ...", perfumes_csv)
        df_p = pd.read_csv(perfumes_csv, low_memory=False)
        urls_col = df_p["url"] if "url" in df_p.columns else pd.Series([""] * len(df_p))
        descs_col = df_p["Description"] if "Description" in df_p.columns else pd.Series([""] * len(df_p))
        accords_col = df_p["Main Accords"] if "Main Accords" in df_p.columns else pd.Series([""] * len(df_p))
        perfumers_col = df_p["Perfumers"] if "Perfumers" in df_p.columns else pd.Series([""] * len(df_p))
        gender_col = df_p["Gender"] if "Gender" in df_p.columns else pd.Series([""] * len(df_p))
        rating_val_col = df_p["Rating Value"] if "Rating Value" in df_p.columns else pd.Series([None] * len(df_p))
        rating_cnt_col = df_p["Rating Count"] if "Rating Count" in df_p.columns else pd.Series([None] * len(df_p))

        for url, desc_raw, acc_raw, perf_raw, gend_raw, r_val, r_cnt in zip(
            urls_col, descs_col, accords_col, perfumers_col, gender_col, rating_val_col, rating_cnt_col
        ):
            pid, url_brand, url_name = _extract_id_and_names_from_url(url)
            if pid is None:
                continue
            desc = str(desc_raw or "").strip() if pd.notna(desc_raw) else ""
            accords = _parse_py_list_str(acc_raw)
            perfumers = _parse_py_list_str(perf_raw)
            gender_raw = str(gend_raw or "").lower()
            if "women and men" in gender_raw or "unisex" in gender_raw:
                gender = "unisex"
            elif "women" in gender_raw or "female" in gender_raw:
                gender = "female"
            elif "men" in gender_raw or "male" in gender_raw:
                gender = "male"
            else:
                gender = "unisex"

            top_m = _DESC_TOP_RE.search(desc)
            mid_m = _DESC_MID_RE.search(desc)
            base_m = _DESC_BASE_RE.search(desc)
            year_m = _DESC_YEAR_RE.search(desc)

            top_notes = _parse_sentence_notes(top_m.group(1)) if top_m else []
            mid_notes = _parse_sentence_notes(mid_m.group(1)) if mid_m else []
            base_notes = _parse_sentence_notes(base_m.group(1)) if base_m else []
            year_val = int(year_m.group(1)) if year_m else None

            merged_by_id[pid] = {
                "olga_id": pid,
                "name": url_name,
                "brand": url_brand,
                "gender": gender,
                "year": year_val,
                "rating_value": _parse_european_float(r_val),
                "rating_count": _parse_int_clean(r_cnt),
                "perfumers": ", ".join(perfumers),
                "description": desc,
                "accords": _accords_to_pipe(accords),
                "notes_top": _notes_to_pipe(top_notes),
                "notes_middle": _notes_to_pipe(mid_notes),
                "notes_base": _notes_to_pipe(base_notes),
                "olga_origin": "fra_perfumes",
            }

    # 2. Overlay fra_cleaned.csv (~24k rows with explicit structured Top/Middle/Base, Year, Perfumer1/2)
    if cleaned_csv.exists():
        logger.info("Reading Olga fra_cleaned.csv from %s ...", cleaned_csv)
        df_c = pd.read_csv(cleaned_csv, sep=";", encoding="latin1", low_memory=False)
        for idx, row in df_c.iterrows():
            url = row.get("url", "")
            pid, url_brand, url_name = _extract_id_and_names_from_url(url)
            if pid is None:
                continue
            brand = str(row.get("Brand") or url_brand).replace("-", " ").strip().title()
            name = str(row.get("Perfume") or url_name).replace("-", " ").strip().title()
            gender_raw = str(row.get("Gender") or "").strip().lower()
            if gender_raw in {"men", "male"}:
                gender = "male"
            elif gender_raw in {"women", "female"}:
                gender = "female"
            else:
                gender = "unisex"

            year_val = _parse_int_clean(row.get("Year"))
            rating_val = _parse_european_float(row.get("Rating Value"))
            rating_cnt = _parse_int_clean(row.get("Rating Count"))

            perfumers_parts = [
                str(row.get(c)).strip()
                for c in ("Perfumer1", "Perfumer2")
                if pd.notna(row.get(c)) and str(row.get(c)).strip().lower() not in {"unknown", "nan", ""}
            ]
            perfumers_str = ", ".join(dict.fromkeys(perfumers_parts))

            accords_list = [
                str(row.get(f"mainaccord{k}")).strip()
                for k in range(1, 6)
                if pd.notna(row.get(f"mainaccord{k}"))
            ]
            accords_pipe = _accords_to_pipe(accords_list)

            top_pipe = _notes_to_pipe(_parse_comma_notes(row.get("Top")))
            mid_pipe = _notes_to_pipe(_parse_comma_notes(row.get("Middle")))
            base_pipe = _notes_to_pipe(_parse_comma_notes(row.get("Base")))

            existing = merged_by_id.get(pid)
            if existing is None:
                merged_by_id[pid] = {
                    "olga_id": pid,
                    "name": name,
                    "brand": brand,
                    "gender": gender,
                    "year": year_val,
                    "rating_value": rating_val,
                    "rating_count": rating_cnt,
                    "perfumers": perfumers_str,
                    "description": "",
                    "accords": accords_pipe,
                    "notes_top": top_pipe,
                    "notes_middle": mid_pipe,
                    "notes_base": base_pipe,
                    "olga_origin": "fra_cleaned",
                }
            else:
                # Prefer explicit fra_cleaned pyramid & metadata while keeping fra_perfumes description + longer accords
                if top_pipe:
                    existing["notes_top"] = top_pipe
                if mid_pipe:
                    existing["notes_middle"] = mid_pipe
                if base_pipe:
                    existing["notes_base"] = base_pipe
                if year_val is not None:
                    existing["year"] = year_val
                if perfumers_str and not existing["perfumers"]:
                    existing["perfumers"] = perfumers_str
                if accords_pipe and len(accords_pipe.split("|")) > len(existing["accords"].split("|") if existing["accords"] else []):
                    existing["accords"] = accords_pipe
                if rating_val is not None and existing["rating_value"] is None:
                    existing["rating_value"] = rating_val
                if rating_cnt is not None and existing["rating_count"] is None:
                    existing["rating_count"] = rating_cnt
                existing["olga_origin"] = "fra_cleaned+fra_perfumes"

    if not merged_by_id:
        return None, 0

    olga_df = pd.DataFrame(merged_by_id.values())
    olga_df["olga_id"] = olga_df["olga_id"].astype("int64")
    olga_df["year"] = pd.to_numeric(olga_df["year"], errors="coerce").astype("Int64")
    olga_df["rating_value"] = pd.to_numeric(olga_df["rating_value"], errors="coerce").astype("float64")
    olga_df["rating_count"] = pd.to_numeric(olga_df["rating_count"], errors="coerce").astype("Int64")
    olga_df["_ingested_at_utc"] = ingested_at

    bronze_dir.mkdir(parents=True, exist_ok=True)
    out_path = bronze_dir / "perfumes_olga.parquet"
    olga_df.to_parquet(out_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Bronze perfumes_olga: %d unique IDs -> %s (%.2f MB)",
        len(olga_df),
        out_path,
        out_path.stat().st_size / 1e6,
    )
    return out_path, len(olga_df)


def build_bronze_ecommerce(
    raw_ecommerce_dir: Path = RAW_ECOMMERCE_DIR,
    bronze_dir: Path = BRONZE_DATA_DIR,
    ingested_at: str | None = None,
) -> tuple[Path | None, int]:
    """Ingest optional Brick 2 e-commerce pricing CSVs into Bronze Parquet."""
    if not raw_ecommerce_dir.exists():
        logger.info("No e-commerce directory at %s; skipping Brick 2 Bronze.", raw_ecommerce_dir)
        return None, 0

    csv_files = sorted(raw_ecommerce_dir.glob("*.csv"))
    if not csv_files:
        logger.info("No CSV files found in %s; skipping Brick 2 Bronze.", raw_ecommerce_dir)
        return None, 0

    ingested_at = ingested_at or datetime.now(timezone.utc).isoformat()
    frames: list[pd.DataFrame] = []
    for csv_file in csv_files:
        logger.info("Reading e-commerce pricing CSV: %s ...", csv_file)
        part = pd.read_csv(csv_file, low_memory=False)
        dropped_img = [c for c in part.columns if c.lower() in FORBIDDEN_IMAGE_COLUMNS]
        if dropped_img:
            part = part.drop(columns=dropped_img)
        part["_source_file"] = csv_file.name
        part["_ingested_at_utc"] = ingested_at
        frames.append(part)

    ecom_df = pd.concat(frames, ignore_index=True)
    if "price" in ecom_df.columns:
        ecom_df["price"] = pd.to_numeric(ecom_df["price"], errors="coerce")

    bronze_dir.mkdir(parents=True, exist_ok=True)
    out_path = bronze_dir / "ecommerce_listings.parquet"
    ecom_df.to_parquet(out_path, index=False, engine="pyarrow", compression="snappy")
    logger.info(
        "Wrote Bronze ecommerce_listings: %d rows from %d CSVs -> %s (%.2f MB)",
        len(ecom_df),
        len(csv_files),
        out_path,
        out_path.stat().st_size / 1e6,
    )
    return out_path, len(ecom_df)


def run_bronze(
    raw_dir: Path = RAW_DATA_DIR,
    bronze_dir: Path = BRONZE_DATA_DIR,
    raw_olga_dir: Path | None = None,
    raw_ecommerce_dir: Path | None = None,
) -> dict[str, object]:
    """Execute the full Bronze ingestion layer (Primary + optional Brick 1 & 2)."""
    ingested_at = datetime.now(timezone.utc).isoformat()
    olga_dir = raw_olga_dir or (raw_dir / "fragrantica_olga" if raw_dir != RAW_DATA_DIR else RAW_OLGA_DIR)
    ecom_dir = raw_ecommerce_dir or (raw_dir / "ecommerce_prices" if raw_dir != RAW_DATA_DIR else RAW_ECOMMERCE_DIR)

    perfumes_path, n_perfumes = build_bronze_perfumes(raw_dir, bronze_dir, ingested_at)
    edges_path, n_edges = build_bronze_similar_edges(raw_dir, bronze_dir, ingested_at)
    olga_path, n_olga = build_bronze_olga(olga_dir, bronze_dir, ingested_at)
    ecom_path, n_ecom = build_bronze_ecommerce(ecom_dir, bronze_dir, ingested_at)

    metadata = {
        "layer": "bronze",
        "built_at_utc": ingested_at,
        "raw_dir": str(raw_dir),
        "tables": {
            "perfumes": {
                "path": perfumes_path.name,
                "rows": n_perfumes,
                "size_mb": round(perfumes_path.stat().st_size / 1e6, 2),
            },
            "similar_edges": {
                "path": edges_path.name if edges_path else None,
                "rows": n_edges,
                "size_mb": round(edges_path.stat().st_size / 1e6, 2) if edges_path else 0.0,
            },
            "perfumes_olga": {
                "path": olga_path.name if olga_path else None,
                "rows": n_olga,
                "size_mb": round(olga_path.stat().st_size / 1e6, 2) if olga_path else 0.0,
            },
            "ecommerce_listings": {
                "path": ecom_path.name if ecom_path else None,
                "rows": n_ecom,
                "size_mb": round(ecom_path.stat().st_size / 1e6, 2) if ecom_path else 0.0,
            },
        },
    }
    meta_path = bronze_dir / "bronze_metadata.json"
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    logger.info("Bronze layer complete. Metadata -> %s", meta_path)
    return metadata


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build Bronze Parquet tables from Raw data.")
    parser.add_argument("--raw-dir", type=Path, default=RAW_DATA_DIR)
    parser.add_argument("--bronze-dir", type=Path, default=BRONZE_DATA_DIR)
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    run_bronze(raw_dir=args.raw_dir, bronze_dir=args.bronze_dir)
