"""Sub-millisecond Oriental Dupe Similarity Engine for `ml-service`."""

from __future__ import annotations

import logging
import math
import time
from pathlib import Path
from typing import Any

import duckdb
import joblib
import lightgbm as lgb
import numpy as np
from catboost import CatBoostRanker
from scipy import sparse

from app.schemas import (
    AutoFidelityTier,
    DupeItem,
    DupeSearchResponse,
    PriceComparison,
    PyramidComparison,
    PyramidTierDiff,
)
from app.services.reranker_features import compute_pair_features_for_query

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


def _normalize_note_seq(raw: Any) -> list[str]:
    if raw is None:
        return []
    out: list[str] = []
    seen: set[str] = set()
    for item in raw:
        name = str(item).strip()
        if not name:
            continue
        key = name.lower()
        if key not in seen:
            seen.add(key)
            out.append(name)
    return out


def _compute_tier_diff(ref_notes: list[str], cand_notes: list[str]) -> PyramidTierDiff:
    if not ref_notes and not cand_notes:
        return PyramidTierDiff()
    ref_map = {n.lower(): n for n in ref_notes}
    cand_map = {n.lower(): n for n in cand_notes}
    ref_keys = set(ref_map.keys())
    cand_keys = set(cand_map.keys())
    union_size = len(ref_keys | cand_keys)
    shared_keys = ref_keys & cand_keys

    shared = [ref_map[k] for k in ref_map if k in shared_keys][:6]
    extra = [cand_map[k] for k in cand_map if k not in ref_keys][:4]
    missing = [ref_map[k] for k in ref_map if k not in cand_keys][:4]
    match_pct = int(round(100.0 * len(shared_keys) / union_size)) if union_size > 0 else None
    return PyramidTierDiff(
        match_pct=match_pct,
        shared=shared,
        extra=extra,
        missing=missing,
    )


def _compute_auto_fidelity_tier(
    similarity_score: float,
    curated_grade: str | None,
    base_match_pct: int | None,
) -> AutoFidelityTier:
    if curated_grade == "exact_clone":
        return "very_close"
    if curated_grade == "close_twist":
        return "close_interpretation"
    if similarity_score >= 0.80 or (
        similarity_score >= 0.70 and (base_match_pct is None or base_match_pct >= 50)
    ):
        return "very_close"
    if similarity_score >= 0.52:
        return "close_interpretation"
    return "creative_twist"


class OrientalDupeEngine:
    """Loads sparse L2-normalized similarity matrices and serves top-K Oriental dupes."""

    def __init__(self, artifacts_dir: Path, duckdb_path: Path | None = None) -> None:
        self._sim_dir = artifacts_dir / "similarity"
        self._rerank_dir = artifacts_dir / "reranker"
        self._duckdb_path = duckdb_path
        self._duckdb_con: duckdb.DuckDBPyConnection | None = None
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
        self._ori_prices_100ml: np.ndarray = np.array([])
        self._all_prices_100ml: np.ndarray = np.array([])
        self._all_price_confidence: np.ndarray = np.array([])
        self._community_badges: dict[tuple[str, str], tuple[int, float]] = {}
        self._curated_grades: dict[tuple[str, str], str] = {}
        # Optional Stage-2 Learning-to-Rank Re-ranker
        self._reranker_model: Any = None
        self._reranker_type: str | None = None
        self._reranker_store: dict[str, Any] | None = None
        self._reranker_include_priors: bool = True
        self._reranker_top_m: int = 60

    @property
    def is_ready(self) -> bool:
        return self._all_mat is not None and self._ori_mat_T is not None

    @property
    def reranker_ready(self) -> bool:
        return self._reranker_model is not None and self._reranker_store is not None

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
        self._ori_prices_100ml = np.asarray(
            [
                float(c["price_per_100ml_eur"])
                if c.get("price_per_100ml_eur") is not None and not math.isnan(float(c["price_per_100ml_eur"]))
                else np.nan
                for c in self._oriental_candidates
            ],
            dtype=np.float32,
        )
        if "all_prices_100ml" in meta:
            self._all_prices_100ml = np.asarray(meta["all_prices_100ml"], dtype=np.float32)
            self._all_price_confidence = np.asarray(meta["all_price_confidence"], dtype=object)
        else:
            self._all_prices_100ml = np.full(self._all_mat.shape[0], np.nan, dtype=np.float32)
            self._all_price_confidence = np.full(self._all_mat.shape[0], "none", dtype=object)

        # Optionally load community-validated + curated dupe pairs for UI badges
        if self._duckdb_path and self._duckdb_path.exists():
            try:
                self._duckdb_con = duckdb.connect(str(self._duckdb_path), read_only=True)
                cur = self._duckdb_con.cursor()
                try:
                    rows = cur.execute(
                        """
                        SELECT reference_perfume_id, dupe_perfume_id, up_votes, approval_ratio
                        FROM gold.dupe_eval_ground_truth;
                        """
                    ).fetchall()
                    curated_rows = []
                    try:
                        curated_rows = cur.execute(
                            """
                            SELECT reference_perfume_id, dupe_perfume_id, match_grade
                            FROM gold.dupe_curated_ground_truth;
                            """
                        ).fetchall()
                    except Exception:
                        curated_rows = []
                finally:
                    cur.close()
                self._community_badges = {
                    (str(r[0]), str(r[1])): (int(r[2]), round(float(r[3]), 4))
                    for r in rows
                }
                self._curated_grades = {
                    (str(r[0]), str(r[1])): str(r[2])
                    for r in curated_rows
                }
            except Exception as exc:
                logger.warning("Could not load community/curated dupe badges from DuckDB: %s", exc)
                self._duckdb_con = None

        # Optionally load Stage-2 Learning-to-Rank Re-ranker artifacts
        store_path = self._rerank_dir / "reranker_store.joblib"
        if store_path.exists():
            try:
                t_rr = time.perf_counter()
                rr_meta = joblib.load(store_path)
                rr_type = str(rr_meta.get("champion_type") or "")
                model_file = self._rerank_dir / str(rr_meta.get("model_file") or "")
                if model_file.exists():
                    if rr_type == "catboost":
                        cb = CatBoostRanker()
                        cb.load_model(str(model_file))
                        self._reranker_model = cb
                    elif rr_type == "lightgbm" and model_file.suffix == ".txt":
                        self._reranker_model = lgb.Booster(model_file=str(model_file))
                    else:
                        self._reranker_model = joblib.load(model_file)
                    self._reranker_type = rr_type
                    self._reranker_store = rr_meta["store"]
                    self._reranker_include_priors = bool(rr_meta.get("include_catalog_priors", True))
                    self._reranker_top_m = int(rr_meta.get("stage1_top_m", 60))
                    logger.info(
                        "Loaded Stage-2 Re-ranker (%s / %s) in %.2fs.",
                        rr_meta.get("champion_name"),
                        rr_type,
                        time.perf_counter() - t_rr,
                    )
            except Exception as exc:
                logger.warning("Could not load Stage-2 Re-ranker artifacts: %s", exc)
                self._reranker_model = None
                self._reranker_store = None

        logger.info(
            "Loaded OrientalDupeEngine in %.2fs (%d perfumes, %d oriental candidates, %d community badges, %d curated pairs, reranker=%s).",
            time.perf_counter() - t0,
            self._all_mat.shape[0],
            len(self._oriental_candidates),
            len(self._community_badges),
            len(self._curated_grades),
            self.reranker_ready,
        )

    def _fetch_tiered_notes_map(
        self, perfume_ids: list[str]
    ) -> dict[str, tuple[list[str], list[str], list[str]]]:
        """Fetch top/middle/base note arrays for a small batch of IDs via persistent `:ro` cursor (< 1 ms)."""
        if not perfume_ids or self._duckdb_con is None:
            return {}
        unique_ids = list(dict.fromkeys(perfume_ids))
        placeholders = ", ".join("?" for _ in unique_ids)
        try:
            cur = self._duckdb_con.cursor()
            try:
                rows = cur.execute(
                    f"""
                    SELECT perfume_id, top_note_names, middle_note_names, base_note_names
                    FROM gold.catalog_perfumes
                    WHERE perfume_id IN ({placeholders});
                    """,
                    unique_ids,
                ).fetchall()
            finally:
                cur.close()
        except Exception as exc:
            logger.debug("Could not fetch tiered notes for pyramid comparison: %s", exc)
            return {}

        out: dict[str, tuple[list[str], list[str], list[str]]] = {}
        for row in rows:
            pid = str(row[0])
            out[pid] = (
                _normalize_note_seq(row[1]),
                _normalize_note_seq(row[2]),
                _normalize_note_seq(row[3]),
            )
        return out

    def find_dupes(
        self,
        perfume_id: str,
        limit: int = 10,
        min_similarity: float = 0.0,
        olfactory_family: str | None = None,
        concentration_type: str | None = None,
        max_price_eur: float | None = None,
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

        if max_price_eur is not None:
            over_or_unknown = np.isnan(self._ori_prices_100ml) | (self._ori_prices_100ml > max_price_eur)
            sims[over_or_unknown] = -1.0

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

        # Stage 1: retrieve top-M pool (M=60 when Stage-2 reranker is active, else K)
        use_reranker = self.reranker_ready and valid_count > 1
        pool_k = min(max(self._reranker_top_m, k), valid_count) if use_reranker else k

        if pool_k < len(sims):
            pool_idx = np.argpartition(sims, -pool_k)[-pool_k:]
            pool_idx = pool_idx[np.argsort(sims[pool_idx])[::-1]]
        else:
            pool_idx = np.argsort(sims)[::-1][:pool_k]

        rerank_scores_by_idx: dict[int, float] = {}
        did_rerank = False
        if use_reranker and len(pool_idx) >= 2 and self._reranker_store is not None:
            pool_sims = sims[pool_idx].astype(np.float32)
            X_pair = compute_pair_features_for_query(
                ref_row=row_idx,
                cand_indices=pool_idx.astype(np.int32),
                stage1_scores=pool_sims,
                store=self._reranker_store,
                include_catalog_priors=self._reranker_include_priors,
            )
            if self._reranker_type == "sklearn":
                rr_scores = self._reranker_model.predict_proba(X_pair)[:, 1]
            else:
                rr_scores = self._reranker_model.predict(X_pair)
            order = np.argsort(rr_scores)[::-1][:k]
            top_idx = pool_idx[order]
            for pos in order:
                rerank_scores_by_idx[int(pool_idx[pos])] = round(float(rr_scores[pos]), 4)
            did_rerank = True
        else:
            top_idx = pool_idx[:k]

        ref_notes_ordered = _normalize_note_seq(self._all_notes_list[row_idx])
        ref_notes_lower = {n.lower(): n for n in ref_notes_ordered}
        ref_accords = set(self._all_accords_list[row_idx])
        ref_price = _clean_float(self._all_prices_100ml[row_idx]) if len(self._all_prices_100ml) > row_idx else None
        ref_price_conf = str(self._all_price_confidence[row_idx]) if len(self._all_price_confidence) > row_idx else "none"

        # Single indexed DuckDB batch lookup for Pyramid Mirror (ref + top-K candidates only)
        cand_ids_to_fetch = [perfume_id] + [
            str(self._oriental_candidates[int(idx)]["perfume_id"])
            for idx in top_idx
            if float(sims[int(idx)]) >= max(0.0, min_similarity)
        ]
        tiered_notes_map = self._fetch_tiered_notes_map(cand_ids_to_fetch)
        ref_tiers = tiered_notes_map.get(perfume_id)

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
            cand_notes = _normalize_note_seq(raw_notes)
            cand_accords = list(raw_accords) if raw_accords is not None else []
            cand_notes_lower = {n.lower(): n for n in cand_notes}

            shared_notes = [n for k, n in ref_notes_lower.items() if k in cand_notes_lower]
            extra_notes = [n for k, n in cand_notes_lower.items() if k not in ref_notes_lower][:6]
            missing_notes = [n for k, n in ref_notes_lower.items() if k not in cand_notes_lower][:6]
            shared_accords = sorted(ref_accords.intersection(set(cand_accords)))

            pyramid_cmp: PyramidComparison | None = None
            cand_tiers = tiered_notes_map.get(cand_id)
            if ref_tiers is not None and cand_tiers is not None:
                ref_has_tiers = any(ref_tiers)
                cand_has_tiers = any(cand_tiers)
                if ref_has_tiers and cand_has_tiers:
                    pyramid_cmp = PyramidComparison(
                        has_tiered_comparison=True,
                        top=_compute_tier_diff(ref_tiers[0], cand_tiers[0]),
                        heart=_compute_tier_diff(ref_tiers[1], cand_tiers[1]),
                        base=_compute_tier_diff(ref_tiers[2], cand_tiers[2]),
                    )

            badge = self._community_badges.get((perfume_id, cand_id))
            curated_grade = self._curated_grades.get((perfume_id, cand_id))
            auto_tier = _compute_auto_fidelity_tier(
                similarity_score=min(1.0, max(0.0, score)),
                curated_grade=curated_grade,
                base_match_pct=pyramid_cmp.base.match_pct if pyramid_cmp else None,
            )

            dupe_price = _clean_float(cand.get("price_per_100ml_eur"))
            dupe_conf = str(cand.get("price_confidence") or "none")
            if dupe_price is None:
                dupe_conf = "none"

            pricing_cmp: PriceComparison | None = None
            if ref_price is not None and dupe_price is not None and dupe_price > 0:
                savings = round(ref_price - dupe_price, 2)
                ratio = round(ref_price / dupe_price, 2)
                savings_pct = round((1.0 - dupe_price / ref_price) * 100.0, 1) if ref_price > 0 else None
                cmp_conf = "high" if (ref_price_conf == "high" and dupe_conf == "high") else "medium"
                pricing_cmp = PriceComparison(
                    reference_price_100ml_eur=round(ref_price, 2),
                    dupe_price_100ml_eur=round(dupe_price, 2),
                    price_ratio=ratio,
                    estimated_savings_eur=savings,
                    savings_pct=savings_pct,
                    confidence=cmp_conf,
                )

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
                    rerank_score=rerank_scores_by_idx.get(int(idx)),
                    shared_notes=shared_notes,
                    extra_notes=extra_notes,
                    missing_notes=missing_notes,
                    shared_accords=shared_accords,
                    auto_fidelity_tier=auto_tier,
                    pyramid_comparison=pyramid_cmp,
                    rating_score=_clean_float(cand.get("rating_score")),
                    longevity_score=_clean_float(cand.get("longevity_score")),
                    sillage_score=_clean_float(cand.get("sillage_score")),
                    community_validated=badge is not None,
                    community_up_votes=badge[0] if badge else 0,
                    community_approval_ratio=badge[1] if badge else None,
                    curated_grade=curated_grade,
                    price_per_100ml_eur=round(dupe_price, 2) if dupe_price is not None else None,
                    price_confidence=dupe_conf,
                    pricing_comparison=pricing_cmp,
                )
            )

        return DupeSearchResponse(
            reference_perfume_id=perfume_id,
            dupes=dupes,
            total_candidates_scanned=len(self._oriental_candidates),
            reranked=did_rerank,
            inference_ms=round((time.perf_counter() - t0) * 1000.0, 2),
            cached=False,
        )

    def close(self) -> None:
        """Close the persistent read-only DuckDB connection on service shutdown."""
        if self._duckdb_con is not None:
            try:
                self._duckdb_con.close()
            except Exception:  # pragma: no cover
                pass
            self._duckdb_con = None
