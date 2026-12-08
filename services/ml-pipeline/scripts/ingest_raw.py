"""Step 0 (Raw Layer): Download ledecanteur/fragrantica-perfumes via kagglehub.

Downloads the Kaggle dataset into the local Medallion `data/raw/` directory
and writes a SHA-256 provenance manifest (`manifest.json`).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import logging
import shutil
from datetime import datetime, timezone
from pathlib import Path

import kagglehub

from config import KAGGLE_DATASET_SLUG, RAW_DATA_DIR

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.ingest_raw")


def compute_sha256(file_path: Path, chunk_size: int = 1024 * 1024) -> str:
    """Compute SHA-256 checksum of a file in streaming chunks."""
    digest = hashlib.sha256()
    with file_path.open("rb") as handle:
        while chunk := handle.read(chunk_size):
            digest.update(chunk)
    return digest.hexdigest()


def ingest_raw_dataset(
    dataset_slug: str = KAGGLE_DATASET_SLUG,
    output_dir: Path = RAW_DATA_DIR,
    force_download: bool = False,
) -> Path:
    """Download the Kaggle dataset and materialize immutable raw files + manifest."""
    output_dir.mkdir(parents=True, exist_ok=True)
    logger.info("Downloading Kaggle dataset '%s' via kagglehub...", dataset_slug)

    cache_path = Path(
        kagglehub.dataset_download(dataset_slug, force_download=force_download)
    )
    logger.info("Kaggle cache directory: %s", cache_path)

    source_files = sorted(p for p in cache_path.rglob("*") if p.is_file())
    if not source_files:
        raise FileNotFoundError(
            f"No files found in downloaded Kaggle directory: {cache_path}"
        )

    manifest_files: list[dict[str, object]] = []
    for src in source_files:
        rel_path = src.relative_to(cache_path)
        dst = output_dir / rel_path
        dst.parent.mkdir(parents=True, exist_ok=True)

        if force_download or not dst.exists() or dst.stat().st_size != src.stat().st_size:
            logger.info("Copying %s (%.2f MB) -> %s", rel_path, src.stat().st_size / 1e6, dst)
            shutil.copy2(src, dst)
        else:
            logger.info("Already present with matching size: %s", dst)

        manifest_files.append(
            {
                "filename": str(rel_path),
                "size_bytes": dst.stat().st_size,
                "size_mb": round(dst.stat().st_size / 1e6, 2),
                "sha256": compute_sha256(dst),
            }
        )

    manifest = {
        "dataset_slug": dataset_slug,
        "ingested_at_utc": datetime.now(timezone.utc).isoformat(),
        "kaggle_cache_path": str(cache_path),
        "files": manifest_files,
    }
    manifest_path = output_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    logger.info("Raw ingestion complete. Manifest written to %s", manifest_path)
    return manifest_path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Download Fragrantica Kaggle dataset into the Raw Medallion layer."
    )
    parser.add_argument(
        "--dataset",
        default=KAGGLE_DATASET_SLUG,
        help="Kaggle dataset slug (default: ledecanteur/fragrantica-perfumes).",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=RAW_DATA_DIR,
        help="Destination directory for raw files.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Force re-download from Kaggle and overwrite local raw files.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    ingest_raw_dataset(
        dataset_slug=args.dataset,
        output_dir=args.output_dir,
        force_download=args.force,
    )
