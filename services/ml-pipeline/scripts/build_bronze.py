"""Step 1 (Bronze Layer): Convert immutable Raw Kaggle files into typed Parquet.

Reads:
  - data/raw/perfumes.csv
  - data/raw/perfumes.jsonl (for community `similar.reminds_me_of` edges)

Writes:
  - data/bronze/perfumes.parquet
  - data/bronze/similar_edges.parquet
  - data/bronze/bronze_metadata.json
"""

from __future__ import annotations

import argparse
import json
import logging
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from config import BRONZE_DATA_DIR, RAW_DATA_DIR

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.build_bronze")

# Explicitly exclude any copyrighted image URL columns (IP compliance rule)
FORBIDDEN_IMAGE_COLUMNS = {"picture", "thumbnail", "image", "image_url"}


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


def run_bronze(
    raw_dir: Path = RAW_DATA_DIR,
    bronze_dir: Path = BRONZE_DATA_DIR,
) -> dict[str, object]:
    """Execute the full Bronze ingestion layer."""
    ingested_at = datetime.now(timezone.utc).isoformat()
    perfumes_path, n_perfumes = build_bronze_perfumes(raw_dir, bronze_dir, ingested_at)
    edges_path, n_edges = build_bronze_similar_edges(raw_dir, bronze_dir, ingested_at)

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
