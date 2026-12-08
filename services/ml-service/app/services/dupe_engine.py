"""Sub-millisecond Oriental Dupe Similarity Engine for `ml-service`."""

from __future__ import annotations

import logging
import math
import time
from pathlib import Path
from typing import Any

import duckdb
import joblib
import numpy as np
from scipy import sparse

from app.schemas import DupeItem, DupeSearchResponse

logger = logging.getLogger("mirat_oud.ml_service.dupe_engine")


def _clean_float(val: Any) -> float | None:
    if val is None:
        return None
    try:
        f = float(val)
        return None if math.isnan(f) or math.isinf(f) else round(f, 4)
    except (ValueError, TypeError):
        return None


def _clean_int_or_none(val: Any) -> int | None:
    if val is None:
        return None
    try:
        f = float(val)
        return None if math.isnan(f) else int(f)
    except (ValueError, TypeError):
        return None


class OrientalDupeEngine:
    """Loads sparse L2-normalized similarity matrices and serves top-K Oriental dupes."""

    def __init__(self, artifacts_dir: Path, duckdb_path: Path | None = None) -> None:
        self._sim_dir = artifacts_dir / "similarity"
        self._duckdb_path = duckdb_path
        self._all_mat: sparse.csr_matrix | None = None
        self._ori_mat_T: sparse.csr_matrix | None = None
        self._perfume_id_to_row: dict[str, int] = {}
        self._all_brands_norm: np.ndarray = np.array([])
        self._all_notes_list: list[list[str]] = []
        self._all_accords_list: list[list[str]] = []
        self._oriental_candidates: list[dict[str, Any]] = []
        self._ori_brands_norm: np.ndarray = np.array([])
        self._ori_families: np.ndarray = np.array([])
        self._ori_concentrations: np.ndarray = np.array([])
        self._community_badges: dict[tuple[str, str], tuple[int, float]] = {}

    @property
    def is_ready(self) -> bool:
        return self._all_mat is not None and self._ori_mat_T is not None

    @property
    def oriental_candidates_count(self) -> int:
        return len(self._oriental_candidates)

    def load(self) -> None:
        all_path = self._sim_dir / "all_perfumes_matrix.npz"
        ori_path = self._sim_dir / "oriental_candidates_matrix.npz"
        meta_path = self._sim_dir / "similarity_index_meta.joblib"

        if not (all_path.exists() and ori_path.exists() and meta_path.exists()):
            logger.warning("Similarity artifacts missing in %s; engine not ready.", self._sim_dir)
            return

        t0 = time.perf_counter()
        self._all_mat = sparse.load_npz(all_path).tocsr()
        ori_mat = sparse.load_npz(ori_path).tocsr()
        self._ori_mat_T = ori_mat.T.tocsr()

        meta = joblib.load(meta_path)
        self._perfume_id_to_row = meta["perfume_id_to_row"]
        self._all_brands_norm = np.asarray(meta["all_brands_norm"], dtype=object)
        self._all_notes_list = meta["all_notes_list"]
        self._all_accords_list = meta["all_accords_list"]
        self._oriental_candidates = meta["oriental_candidates"]
        self._ori_brands_norm = np.asarray(
            [c["brand_normalized"] for c in self._oriental_candidates], dtype=object
        )
        self._ori_families = np.asarray(
            [c["olfactory_family"] for c in self._oriental_candidates], dtype=object
        )
        self._ori_concentrations = np.asarray(
            [str(c.get("concentration_type") or "unknown") for c in self._oriental_candidates],
            dtype=object,
        )

        # Optionally load community-validated dupe pairs for UI badges
        if self._duckdb_path and self._duckdb_path.exists():
            try:
                con = duckdb.connect(str(self._duckdb_path), read_only=True)
                try:
                    rows = con.execute(
                        """
                        SELECT reference_perfume_id, dupe_perfume_id, up_votes, approval_ratio
                        FROM gold.dupe_eval_ground_truth;
                        """
                    ).fetchall()
                finally:
                    con.close()
                self._community_badges = {
                    (str(r[0]), str(r[1])): (int(r[2]), round(float(r[3]), 4))
                    for r in rows
                }
            except Exception as exc:
                logger.warning("Could not load community dupe badges from DuckDB: %s", exc)

        logger.info(
            "Loaded OrientalDupeEngine in %.2fs (%d perfumes, %d oriental candidates, %d community badges).",
            time.perf_counter() - t0,
            self._all_mat.shape[0],
            len(self._oriental_candidates),
            len(self._community_badges),
        )

    def find_dupes(
        self,
        perfume_id: str,
        limit: int = 10,
        min_similarity: float = 0.0,
        olfactory_family: str | None = None,
        concentration_type: str | None = None,
    ) -> DupeSearchResponse | None:
        if not self.is_ready:
            raise RuntimeError("OrientalDupeEngine is not loaded.")

        row_idx = self._perfume_id_to_row.get(perfume_id)
        if row_idx is None:
            return None

        t0 = time.perf_counter()
        assert self._all_mat is not None and self._ori_mat_T is not None
        sims = (self._all_mat[row_idx] @ self._ori_mat_T).toarray().ravel()

        # Exclude exact self and same-brand flankers
        ref_brand_norm = self._all_brands_norm[row_idx]
        sims[self._ori_brands_norm == ref_brand_norm] = -1.0

        if olfactory_family is not None:
            sims[self._ori_families != olfactory_family] = -1.0

        if concentration_type is not None:
            sims[self._ori_concentrations != concentration_type] = -1.0

        valid_count = int(np.sum(sims >= max(0.0, min_similarity)))
        k = min(limit, valid_count)
        if k <= 0:
            return DupeSearchResponse(
                reference_perfume_id=perfume_id,
                dupes=[],
                total_candidates_scanned=len(self._oriental_candidates),
                inference_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                cached=False,
            )

        if k < len(sims):
            top_idx = np.argpartition(sims, -k)[-k:]
            top_idx = top_idx[np.argsort(sims[top_idx])[::-1]]
        else:
            top_idx = np.argsort(sims)[::-1][:k]

        ref_notes = set(self._all_notes_list[row_idx])
        ref_accords = set(self._all_accords_list[row_idx])

        dupes: list[DupeItem] = []
        for idx in top_idx:
            score = float(sims[int(idx)])
            if score < min_similarity or score < 0.0:
                continue
            cand = self._oriental_candidates[int(idx)]
            cand_id = str(cand["perfume_id"])
            if cand_id == perfume_id:
                continue

            raw_notes = cand.get("all_note_names")
            raw_accords = cand.get("accord_names")
            cand_notes = list(raw_notes) if raw_notes is not None else []
            cand_accords = list(raw_accords) if raw_accords is not None else []
            shared_notes = sorted(ref_notes.intersection(set(cand_notes)))
            shared_accords = sorted(ref_accords.intersection(set(cand_accords)))

            badge = self._community_badges.get((perfume_id, cand_id))
            dupes.append(
                DupeItem(
                    perfume_id=cand_id,
                    slug=str(cand.get("slug") or ""),
                    name=str(cand.get("name") or ""),
                    brand=str(cand.get("brand") or ""),
                    year=_clean_int_or_none(cand.get("year")),
                    gender=str(cand.get("gender") or "unisex"),
                    concentration_type=str(cand.get("concentration_type") or "unknown"),
                    olfactory_family=str(cand["olfactory_family"]),
                    similarity_score=round(min(1.0, max(0.0, score)), 4),
                    shared_notes=shared_notes,
                    shared_accords=shared_accords,
                    rating_score=_clean_float(cand.get("rating_score")),
                    longevity_score=_clean_float(cand.get("longevity_score")),
                    sillage_score=_clean_float(cand.get("sillage_score")),
                    community_validated=badge is not None,
                    community_up_votes=badge[0] if badge else 0,
                    community_approval_ratio=badge[1] if badge else None,
                )
            )

        return DupeSearchResponse(
            reference_perfume_id=perfume_id,
            dupes=dupes,
            total_candidates_scanned=len(self._oriental_candidates),
            inference_ms=round((time.perf_counter() - t0) * 1000.0, 2),
            cached=False,
        )
