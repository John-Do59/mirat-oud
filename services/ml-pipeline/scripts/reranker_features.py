"""Shared Stage-2 pairwise feature extraction for Mir'at Oud Two-Stage Dupe Re-ranker.

Guarantees identical feature computation between offline training (`train_reranker.py`)
and real-time serving (`services/ml-service/app/services/dupe_engine.py`).
"""

from __future__ import annotations

import re
from typing import Any

import numpy as np
from scipy import sparse

SUBFAMILY_RE = re.compile(r"\bis an?\s+([A-Za-z\-\s]{3,35}?)\s+fragrance\s+for\b", re.IGNORECASE)
_LAUNCHED_RE = re.compile(r"was launched in\s+\d{4}\.?", re.IGNORECASE)
_NOSE_RE = re.compile(r"the nose behind this fragrance is[^.]+\.?", re.IGNORECASE)
_CREATED_RE = re.compile(r"was created by[^.]+\.?", re.IGNORECASE)
_NON_ALPHA_RE = re.compile(r"[^a-z\s]+")
_WS_RE = re.compile(r"\s+")

OLFACTORY_TEMPORAL_FEATURES: tuple[str, ...] = (
    "stage1_cosine",
    "stage1_rank_inv",
    "stage1_score_gap_to_top1",
    "stage1_score_zscore",
    "raw_notes_cosine",
    "canon_notes_cosine",
    "accords_cosine",
    "desc_tfidf_cosine",
    "base_notes_jaccard",
    "middle_notes_jaccard",
    "top_notes_jaccard",
    "canon_jaccard",
    "accord_jaccard",
    "shared_notes_count",
    "shared_accords_count",
    "same_family",
    "same_subfamily",
    "gender_compat",
    "same_concentration",
    "volatility_abs_diff",
    "year_gap",
    "cand_released_after_ref",
)

FULL_HYBRID_FEATURES: tuple[str, ...] = OLFACTORY_TEMPORAL_FEATURES + (
    "cand_log_popularity",
    "cand_rating_score",
)


def extract_subfamily(description: object) -> str:
    """Extract fine-grained Fragrantica olfactory sub-family from description text."""
    if not isinstance(description, str) or not description:
        return ""
    match = SUBFAMILY_RE.search(description)
    if not match:
        return ""
    return _WS_RE.sub(" ", match.group(1).strip().lower())


def clean_description_for_tfidf(description: object, brand: object, name: object) -> str:
    """Strip brand/name/year/perfumer identifiers so TF-IDF reflects pure olfactory text."""
    if not isinstance(description, str) or not description.strip():
        return ""
    text = description
    text = _LAUNCHED_RE.sub(" ", text)
    text = _NOSE_RE.sub(" ", text)
    text = _CREATED_RE.sub(" ", text)
    text = text.lower()
    for ident in (str(brand or "").lower(), str(name or "").lower()):
        cleaned_id = _NON_ALPHA_RE.sub(" ", ident).strip()
        if len(cleaned_id) >= 3:
            text = text.replace(cleaned_id, " ")
            for tok in cleaned_id.split():
                if len(tok) >= 4:
                    text = re.sub(rf"\b{re.escape(tok)}\b", " ", text)
    text = _NON_ALPHA_RE.sub(" ", text)
    return _WS_RE.sub(" ", text).strip()


def _jaccard_fast(s1: frozenset[int], s2: frozenset[int]) -> float:
    if not s1 or not s2:
        return 0.0
    inter = len(s1 & s2)
    if inter == 0:
        return 0.0
    return inter / (len(s1) + len(s2) - inter)


def compute_pair_features_for_query(
    ref_row: int,
    cand_indices: np.ndarray,
    stage1_scores: np.ndarray,
    store: dict[str, Any],
    include_catalog_priors: bool = True,
) -> np.ndarray:
    """Compute vectorized pairwise feature matrix `(len(cand_indices), n_features)` for one query.

    Designed for < 1.5 ms latency on M = 60 candidates per query.
    """
    m = len(cand_indices)
    n_feats = len(FULL_HYBRID_FEATURES) if include_catalog_priors else len(OLFACTORY_TEMPORAL_FEATURES)
    X = np.zeros((m, n_feats), dtype=np.float32)
    if m == 0:
        return X

    s1 = stage1_scores.astype(np.float32, copy=False)
    top1_score = float(np.max(s1))
    mean_s1 = float(np.mean(s1))
    std_s1 = float(np.std(s1)) + 1e-6

    X[:, 0] = s1
    X[:, 1] = 1.0 / (1.0 + np.arange(m, dtype=np.float32))
    X[:, 2] = s1 - top1_score
    X[:, 3] = (s1 - mean_s1) / std_s1

    # Sub-space sparse cosine similarities (1 x V) @ (M x V).T -> (M,)
    raw_all: sparse.csr_matrix = store["raw_all"]
    raw_ori: sparse.csr_matrix = store["raw_ori"]
    canon_all: sparse.csr_matrix = store["canon_all"]
    canon_ori: sparse.csr_matrix = store["canon_ori"]
    acc_all: sparse.csr_matrix = store["acc_all"]
    acc_ori: sparse.csr_matrix = store["acc_ori"]
    desc_all: sparse.csr_matrix = store["desc_all"]
    desc_ori: sparse.csr_matrix = store["desc_ori"]

    X[:, 4] = (raw_all[ref_row] @ raw_ori[cand_indices].T).toarray().ravel()
    X[:, 5] = (canon_all[ref_row] @ canon_ori[cand_indices].T).toarray().ravel()
    X[:, 6] = (acc_all[ref_row] @ acc_ori[cand_indices].T).toarray().ravel()
    X[:, 7] = (desc_all[ref_row] @ desc_ori[cand_indices].T).toarray().ravel()

    # Tier-specific & canonical Jaccard overlaps
    ref_base: frozenset[int] = store["all_base_sets"][ref_row]
    ref_mid: frozenset[int] = store["all_mid_sets"][ref_row]
    ref_top: frozenset[int] = store["all_top_sets"][ref_row]
    ref_canon: frozenset[int] = store["all_canon_sets"][ref_row]
    ref_acc: frozenset[int] = store["all_acc_sets"][ref_row]
    ref_raw: frozenset[int] = store["all_raw_sets"][ref_row]

    ori_base = store["ori_base_sets"]
    ori_mid = store["ori_mid_sets"]
    ori_top = store["ori_top_sets"]
    ori_canon = store["ori_canon_sets"]
    ori_acc = store["ori_acc_sets"]
    ori_raw = store["ori_raw_sets"]

    for i, c_idx in enumerate(cand_indices):
        ci = int(c_idx)
        X[i, 8] = _jaccard_fast(ref_base, ori_base[ci])
        X[i, 9] = _jaccard_fast(ref_mid, ori_mid[ci])
        X[i, 10] = _jaccard_fast(ref_top, ori_top[ci])
        X[i, 11] = _jaccard_fast(ref_canon, ori_canon[ci])
        X[i, 12] = _jaccard_fast(ref_acc, ori_acc[ci])
        X[i, 13] = float(len(ref_raw & ori_raw[ci])) if (ref_raw and ori_raw[ci]) else 0.0
        X[i, 14] = float(len(ref_acc & ori_acc[ci])) if (ref_acc and ori_acc[ci]) else 0.0

    # Structural, physical & causal temporal features (vectorized NumPy)
    ref_fam = int(store["all_family_ids"][ref_row])
    X[:, 15] = (store["ori_family_ids"][cand_indices] == ref_fam).astype(np.float32)

    ref_sub = int(store["all_subfamily_ids"][ref_row])
    ori_subs = store["ori_subfamily_ids"][cand_indices]
    X[:, 16] = ((ref_sub > 0) & (ori_subs == ref_sub)).astype(np.float32)

    # Gender compatibility: 0=male, 1=female, 2=unisex
    ref_gen = int(store["all_gender_ids"][ref_row])
    ori_gens = store["ori_gender_ids"][cand_indices]
    gen_compat = np.where(
        ori_gens == ref_gen,
        1.0,
        np.where((ref_gen == 2) | (ori_gens == 2), 0.7, 0.0),
    )
    X[:, 17] = gen_compat.astype(np.float32)

    # Concentration compatibility (0 = unknown)
    ref_conc = int(store["all_conc_ids"][ref_row])
    ori_concs = store["ori_conc_ids"][cand_indices]
    conc_compat = np.where(
        (ref_conc == 0) | (ori_concs == 0),
        0.5,
        np.where(ori_concs == ref_conc, 1.0, 0.0),
    )
    X[:, 18] = conc_compat.astype(np.float32)

    # Physical evaporation volatility gap
    ref_vol = float(store["all_volatility"][ref_row])
    X[:, 19] = np.abs(store["ori_volatility"][cand_indices] - ref_vol)

    # Causal temporal gap: dupes typically release >= original year
    ref_yr = float(store["all_years"][ref_row])
    ori_yrs = store["ori_years"][cand_indices]
    valid_yr = np.isfinite(ref_yr) & np.isfinite(ori_yrs)
    year_gap = np.where(valid_yr, np.clip(ori_yrs - ref_yr, -40.0, 40.0), 0.0)
    released_after = np.where(valid_yr, (ori_yrs >= ref_yr).astype(np.float32), 0.5)
    X[:, 20] = year_gap.astype(np.float32)
    X[:, 21] = released_after.astype(np.float32)

    if include_catalog_priors:
        X[:, 22] = store["ori_log_pop"][cand_indices]
        X[:, 23] = store["ori_rating"][cand_indices]

    return X
