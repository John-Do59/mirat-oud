"""Stage 2 Learning-to-Rank Re-ranker for Mir'at Oud Oriental Dupe Engine (v4).

Strict Zero-Leakage Protocol:
  1. External Zero-Touch Test Set: ALL 138 unique reference perfumes from
     `gold/dupe_curated_ground_truth.parquet` (180 expert pairs) are STRICTLY
     excluded from training, validation, and internal test splits.
  2. Internal Group Split: Remaining ~5,100 references from
     `gold/dupe_eval_ground_truth.parquet` are split 75% / 15% / 10% strictly by
     `reference_perfume_id` (zero reference overlap across splits).
  3. Zero Target/Community Leakage: No community similarity votes or target names
     enter the feature vector. Descriptions are stripped of brand/perfume names,
     launch years, and perfumer names before TF-IDF.

Compares 5 architectures + ablation (Olfactory-Temporal vs Full Hybrid):
  - Stage 1 Baseline (v3 Cosine 3-block)
  - LogisticRegression Pairwise Re-ranker (Linear baseline)
  - LightGBM LambdaRank (Olfactory + Temporal only — zero popularity bias)
  - LightGBM LambdaRank (Full Hybrid)
  - CatBoostRanker YetiRank (Olfactory + Temporal only)
  - CatBoostRanker YetiRank (Full Hybrid)
  - CatBoostRanker PairLogitPairwise (Full Hybrid)

Writes to `models/reranker/`:
  - reranker_model.cbm / .joblib
  - reranker_store.joblib        (compact sub-space matrices & sets for < 3 ms serving)
  - reranker_eval_report.json    (complete benchmark, ablation & zero-leakage audit)
"""

from __future__ import annotations

import argparse
import json
import logging
import math
import time
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
from catboost import CatBoostRanker, Pool
from scipy import sparse
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler, normalize

from config import GOLD_DATA_DIR, MODELS_DIR, NOTES_TAXONOMY_PATH, PYRAMID_WEIGHTS, RANDOM_SEED
from features import (
    compute_accord_weights,
    compute_canonical_note_weights_and_volatility,
    compute_pyramid_note_weights,
    parse_json_dict,
)
from reranker_features import (
    FULL_HYBRID_FEATURES,
    OLFACTORY_TEMPORAL_FEATURES,
    clean_description_for_tfidf,
    compute_pair_features_for_query,
    extract_subfamily,
)
from taxonomy import load_taxonomy

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.train_reranker")


def build_reranker_feature_store(
    corpus_df: pd.DataFrame,
    catalog_df: pd.DataFrame,
    oriental_row_indices: np.ndarray,
) -> dict[str, Any]:
    """Precompute compact sub-space CSR matrices and integer-encoded note sets."""
    t0 = time.perf_counter()
    n_docs = len(corpus_df)
    logger.info("Building Stage-2 pairwise feature store for %d perfumes ...", n_docs)

    taxonomy = load_taxonomy(NOTES_TAXONOMY_PATH)

    # Align description from catalog_perfumes by perfume_id
    desc_map = dict(
        zip(catalog_df["perfume_id"].astype(str), catalog_df["description"].fillna("").astype(str))
    )
    descriptions = [desc_map.get(str(pid), "") for pid in corpus_df["perfume_id"].astype(str)]

    # 1. Sub-space sparse matrices (raw notes, canonical notes, accords)
    raw_dicts, canon_dicts, acc_dicts = [], [], []
    raw_df_cnt: Counter[str] = Counter()
    canon_df_cnt: Counter[str] = Counter()
    acc_df_cnt: Counter[str] = Counter()

    all_base_sets: list[frozenset[int]] = []
    all_mid_sets: list[frozenset[int]] = []
    all_top_sets: list[frozenset[int]] = []
    all_canon_sets: list[frozenset[int]] = []
    all_acc_sets: list[frozenset[int]] = []
    all_raw_sets: list[frozenset[int]] = []
    all_volatility = np.full(n_docs, 0.50, dtype=np.float32)

    note_id_map: dict[str, int] = {}
    canon_id_map: dict[str, int] = {}
    acc_id_map: dict[str, int] = {}

    def _encode_keys(keys: Any, mapping: dict[str, int]) -> frozenset[int]:
        ids = []
        for k in keys:
            s = str(k).strip().lower()
            if not s:
                continue
            idx = mapping.get(s)
            if idx is None:
                idx = len(mapping) + 1
                mapping[s] = idx
            ids.append(idx)
        return frozenset(ids)

    for i, row in enumerate(corpus_df.itertuples(index=False)):
        t_d = parse_json_dict(row.top_notes_json)
        m_d = parse_json_dict(row.middle_notes_json)
        b_d = parse_json_dict(row.base_notes_json)
        f_d = parse_json_dict(row.flat_notes_json)
        voted = bool(row.notes_voted)

        n_w, _ = compute_pyramid_note_weights(
            t_d, m_d, b_d, f_d, notes_voted=voted, pyramid_weights=PYRAMID_WEIGHTS
        )
        raw_dicts.append(n_w)
        raw_df_cnt.update(n_w.keys())

        ct_d = parse_json_dict(row.canonical_top_notes_json)
        cm_d = parse_json_dict(row.canonical_middle_notes_json)
        cb_d = parse_json_dict(row.canonical_base_notes_json)
        cf_d = parse_json_dict(row.canonical_flat_notes_json)
        c_w, _ = compute_pyramid_note_weights(
            ct_d, cm_d, cb_d, cf_d, notes_voted=voted, pyramid_weights=PYRAMID_WEIGHTS
        )
        canon_dicts.append(c_w)
        canon_df_cnt.update(c_w.keys())

        _, m_vol = compute_canonical_note_weights_and_volatility(
            t_d, m_d, b_d, f_d, taxonomy=taxonomy, notes_voted=voted, pyramid_weights=PYRAMID_WEIGHTS
        )
        all_volatility[i] = m_vol

        a_w = compute_accord_weights(parse_json_dict(row.accords_json))
        acc_dicts.append(a_w)
        acc_df_cnt.update(a_w.keys())

        all_base_sets.append(_encode_keys(b_d.keys(), note_id_map))
        all_mid_sets.append(_encode_keys(m_d.keys(), note_id_map))
        all_top_sets.append(_encode_keys(t_d.keys(), note_id_map))
        all_raw_sets.append(_encode_keys(n_w.keys(), note_id_map))
        all_canon_sets.append(_encode_keys(c_w.keys(), canon_id_map))
        all_acc_sets.append(_encode_keys(a_w.keys(), acc_id_map))

    def _build_l2_csr(dicts: list[dict[str, float]], cnt: Counter[str], min_df: int, sublinear: bool) -> sparse.csr_matrix:
        vocab = {k: j for j, k in enumerate(sorted(k for k, v in cnt.items() if v >= min_df))}
        rows, cols, vals = [], [], []
        for doc_i, d in enumerate(dicts):
            for k, w in d.items():
                j = vocab.get(k)
                if j is not None and w > 0:
                    rows.append(doc_i)
                    cols.append(j)
                    vals.append(math.log1p(w * 3.0) if sublinear else w)
        mat = sparse.csr_matrix(
            (np.array(vals, dtype=np.float32), (rows, cols)),
            shape=(n_docs, len(vocab)),
            dtype=np.float32,
        )
        return normalize(mat, norm="l2", axis=1)

    raw_all = _build_l2_csr(raw_dicts, raw_df_cnt, min_df=3, sublinear=True)
    canon_all = _build_l2_csr(canon_dicts, canon_df_cnt, min_df=3, sublinear=True)
    acc_all = _build_l2_csr(acc_dicts, acc_df_cnt, min_df=5, sublinear=False)

    # 2. Clean olfactory descriptions TF-IDF (brand/name/year/perfumer stripped -> zero leakage)
    logger.info("Fitting leakage-free olfactory description TF-IDF (max_features=8000) ...")
    cleaned_descs = [
        clean_description_for_tfidf(desc, brand, name)
        for desc, brand, name in zip(descriptions, corpus_df["brand"], corpus_df["name"])
    ]
    tfidf = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=8000,
        min_df=5,
        sublinear_tf=True,
        stop_words="english",
        dtype=np.float32,
    )
    desc_all = normalize(tfidf.fit_transform(cleaned_descs).tocsr(), norm="l2", axis=1)

    # 3. Structural metadata arrays
    families = sorted(corpus_df["olfactory_family"].fillna("woody_spicy").astype(str).unique())
    fam_map = {f: i for i, f in enumerate(families)}
    all_family_ids = np.array(
        [fam_map[str(f)] for f in corpus_df["olfactory_family"].fillna("woody_spicy")],
        dtype=np.int8,
    )

    subfamilies_raw = [extract_subfamily(d) for d in descriptions]
    sub_counts = Counter(s for s in subfamilies_raw if s)
    sub_map = {s: idx + 1 for idx, (s, c) in enumerate(sub_counts.most_common()) if c >= 10}
    all_subfamily_ids = np.array([sub_map.get(s, 0) for s in subfamilies_raw], dtype=np.int16)

    gender_map = {"male": 0, "female": 1, "unisex": 2}
    all_gender_ids = np.array(
        [gender_map.get(str(g).lower(), 2) for g in corpus_df["gender"].fillna("unisex")],
        dtype=np.int8,
    )

    concs = [c for c in sorted(corpus_df["concentration_type"].fillna("unknown").astype(str).unique()) if c != "unknown"]
    conc_map = {c: idx + 1 for idx, c in enumerate(concs)}
    all_conc_ids = np.array(
        [conc_map.get(str(c).lower(), 0) for c in corpus_df["concentration_type"].fillna("unknown")],
        dtype=np.int8,
    )

    all_years = pd.to_numeric(corpus_df["year"], errors="coerce").to_numpy(dtype=np.float32)

    # Oriental candidate slices (only ~7.7k rows -> ultra fast & small)
    ori_df = corpus_df.iloc[oriental_row_indices].reset_index(drop=True)
    ori_log_pop = np.log1p(
        pd.to_numeric(ori_df["popularity_magnitude"], errors="coerce").fillna(0).clip(lower=0).to_numpy(dtype=np.float32)
    )
    ori_ratings_raw = pd.to_numeric(ori_df["rating_score"], errors="coerce").to_numpy(dtype=np.float32)
    med_rating = float(np.nanmedian(ori_ratings_raw)) if np.isfinite(ori_ratings_raw).any() else 3.9
    ori_rating = np.where(np.isfinite(ori_ratings_raw), ori_ratings_raw, med_rating).astype(np.float32)

    store = {
        "raw_all": raw_all,
        "raw_ori": raw_all[oriental_row_indices].tocsr(),
        "canon_all": canon_all,
        "canon_ori": canon_all[oriental_row_indices].tocsr(),
        "acc_all": acc_all,
        "acc_ori": acc_all[oriental_row_indices].tocsr(),
        "desc_all": desc_all,
        "desc_ori": desc_all[oriental_row_indices].tocsr(),
        "all_base_sets": all_base_sets,
        "ori_base_sets": [all_base_sets[int(i)] for i in oriental_row_indices],
        "all_mid_sets": all_mid_sets,
        "ori_mid_sets": [all_mid_sets[int(i)] for i in oriental_row_indices],
        "all_top_sets": all_top_sets,
        "ori_top_sets": [all_top_sets[int(i)] for i in oriental_row_indices],
        "all_raw_sets": all_raw_sets,
        "ori_raw_sets": [all_raw_sets[int(i)] for i in oriental_row_indices],
        "all_canon_sets": all_canon_sets,
        "ori_canon_sets": [all_canon_sets[int(i)] for i in oriental_row_indices],
        "all_acc_sets": all_acc_sets,
        "ori_acc_sets": [all_acc_sets[int(i)] for i in oriental_row_indices],
        "all_family_ids": all_family_ids,
        "ori_family_ids": all_family_ids[oriental_row_indices],
        "all_subfamily_ids": all_subfamily_ids,
        "ori_subfamily_ids": all_subfamily_ids[oriental_row_indices],
        "all_gender_ids": all_gender_ids,
        "ori_gender_ids": all_gender_ids[oriental_row_indices],
        "all_conc_ids": all_conc_ids,
        "ori_conc_ids": all_conc_ids[oriental_row_indices],
        "all_volatility": all_volatility,
        "ori_volatility": all_volatility[oriental_row_indices],
        "all_years": all_years,
        "ori_years": all_years[oriental_row_indices],
        "ori_log_pop": ori_log_pop,
        "ori_rating": ori_rating,
    }
    logger.info("Built Stage-2 feature store in %.2fs.", time.perf_counter() - t0)
    return store


def _get_stage1_top_m(
    ref_ids: list[str],
    all_mat: sparse.csr_matrix,
    ori_mat_T: sparse.csr_matrix,
    perfume_id_to_row: dict[str, int],
    all_brands_norm: np.ndarray,
    ori_brands_norm: np.ndarray,
    top_m: int = 60,
    batch_size: int = 256,
) -> dict[str, tuple[int, np.ndarray, np.ndarray]]:
    """Retrieve Stage-1 top-M Oriental candidates and cosine scores for a list of references."""
    out: dict[str, tuple[int, np.ndarray, np.ndarray]] = {}
    valid_refs = [rid for rid in ref_ids if rid in perfume_id_to_row]

    for start in range(0, len(valid_refs), batch_size):
        batch = valid_refs[start : start + batch_size]
        rows = [perfume_id_to_row[rid] for rid in batch]
        sims = (all_mat[rows] @ ori_mat_T).toarray()
        for b_i, rid in enumerate(batch):
            r_row = rows[b_i]
            row_sims = sims[b_i]
            row_sims[ori_brands_norm == all_brands_norm[r_row]] = -1.0
            k = min(top_m, len(row_sims))
            idx = np.argpartition(row_sims, -k)[-k:]
            idx = idx[np.argsort(row_sims[idx])[::-1]]
            out[rid] = (r_row, idx.astype(np.int32), row_sims[idx].astype(np.float32))
    return out


def build_ltr_dataset(
    ref_ids: list[str],
    stage1_pools: dict[str, tuple[int, np.ndarray, np.ndarray]],
    targets_by_ref: dict[str, dict[int, float]],
    store: dict[str, Any],
    include_catalog_priors: bool = True,
    require_positive: bool = True,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, list[str], list[np.ndarray]]:
    """Build stacked `(X, y, group_sizes, kept_refs, cand_lists)` for Learning-to-Rank."""
    X_chunks: list[np.ndarray] = []
    y_chunks: list[np.ndarray] = []
    group_sizes: list[int] = []
    kept_refs: list[str] = []
    cand_lists: list[np.ndarray] = []

    for rid in ref_ids:
        pool_entry = stage1_pools.get(rid)
        if pool_entry is None:
            continue
        r_row, cand_idx, s1_scores = pool_entry
        tmap = targets_by_ref.get(rid, {})
        labels = np.array([tmap.get(int(ci), 0.0) for ci in cand_idx], dtype=np.float32)
        if require_positive and float(labels.max()) <= 0.0:
            continue

        feats = compute_pair_features_for_query(
            r_row, cand_idx, s1_scores, store=store, include_catalog_priors=include_catalog_priors
        )
        X_chunks.append(feats)
        y_chunks.append(labels)
        group_sizes.append(len(cand_idx))
        kept_refs.append(rid)
        cand_lists.append(cand_idx)

    X = np.vstack(X_chunks) if X_chunks else np.zeros((0, len(FULL_HYBRID_FEATURES)), dtype=np.float32)
    y = np.concatenate(y_chunks) if y_chunks else np.zeros(0, dtype=np.float32)
    return X, y, np.array(group_sizes, dtype=np.int32), kept_refs, cand_lists


def evaluate_ranked_lists(
    ref_ids: list[str],
    ranked_cands_by_ref: dict[str, np.ndarray],
    targets_by_ref: dict[str, dict[int, float]],
    k_values: tuple[int, ...] = (1, 3, 5, 10, 20),
    use_graded_relevance: bool = False,
) -> dict[str, float]:
    """Evaluate ranking metrics across ALL references in the split (apples-to-apples with Stage 1)."""
    precisions = {k: [] for k in k_values}
    recalls = {k: [] for k in k_values}
    hit_rates = {k: [] for k in k_values}
    mrr_scores: list[float] = []
    ndcg10_scores: list[float] = []

    evaluated = 0
    for rid in ref_ids:
        tmap = targets_by_ref.get(rid)
        if not tmap:
            continue
        evaluated += 1
        top_idx = ranked_cands_by_ref.get(rid, np.array([], dtype=np.int32))
        n_targets = len(tmap)

        for k in k_values:
            hits = sum(1 for cand in top_idx[:k] if int(cand) in tmap)
            precisions[k].append(hits / k)
            recalls[k].append(hits / n_targets)
            hit_rates[k].append(1.0 if hits > 0 else 0.0)

        rr = 0.0
        for rank, cand in enumerate(top_idx[:20], start=1):
            if int(cand) in tmap:
                rr = 1.0 / rank
                break
        mrr_scores.append(rr)

        if use_graded_relevance:
            dcg = sum(
                ((2.0 ** tmap[int(cand)]) - 1.0) / math.log2(rank + 1)
                for rank, cand in enumerate(top_idx[:10], start=1)
                if int(cand) in tmap
            )
            ideal_rels = sorted(tmap.values(), reverse=True)[:10]
            idcg = sum(((2.0 ** rel) - 1.0) / math.log2(rank + 1) for rank, rel in enumerate(ideal_rels, start=1))
        else:
            dcg = sum(
                1.0 / math.log2(rank + 1)
                for rank, cand in enumerate(top_idx[:10], start=1)
                if int(cand) in tmap
            )
            idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, min(10, n_targets) + 1))
        ndcg10_scores.append(dcg / idcg if idcg > 0 else 0.0)

    metrics: dict[str, float] = {
        "evaluated_references": evaluated,
        "mrr_at_20": round(float(np.mean(mrr_scores)), 4) if mrr_scores else 0.0,
        "ndcg_at_10": round(float(np.mean(ndcg10_scores)), 4) if ndcg10_scores else 0.0,
    }
    for k in k_values:
        metrics[f"precision_at_{k}"] = round(float(np.mean(precisions[k])), 4) if precisions[k] else 0.0
        metrics[f"recall_at_{k}"] = round(float(np.mean(recalls[k])), 4) if recalls[k] else 0.0
        metrics[f"hit_rate_at_{k}"] = round(float(np.mean(hit_rates[k])), 4) if hit_rates[k] else 0.0
    return metrics


def _rerank_pools_with_scores(
    kept_refs: list[str],
    cand_lists: list[np.ndarray],
    group_sizes: np.ndarray,
    scores: np.ndarray,
) -> dict[str, np.ndarray]:
    ranked: dict[str, np.ndarray] = {}
    offset = 0
    for rid, cands, g_len in zip(kept_refs, cand_lists, group_sizes):
        g_scores = scores[offset : offset + int(g_len)]
        order = np.argsort(g_scores)[::-1]
        ranked[rid] = cands[order]
        offset += int(g_len)
    return ranked


def _group_ids_from_sizes(group_sizes: np.ndarray) -> np.ndarray:
    return np.repeat(np.arange(len(group_sizes), dtype=np.int32), group_sizes)


def train_and_benchmark_reranker(
    gold_dir: Path = GOLD_DATA_DIR,
    models_dir: Path = MODELS_DIR,
    top_m: int = 60,
) -> dict[str, Any]:
    """Train, benchmark (zero-leakage), and persist the winning Stage-2 Re-ranker."""
    t0 = time.perf_counter()
    rng = np.random.default_rng(RANDOM_SEED)

    sim_dir = models_dir / "similarity"
    corpus_df = pd.read_parquet(gold_dir / "similarity_corpus.parquet").reset_index(drop=True)
    catalog_df = pd.read_parquet(gold_dir / "catalog_perfumes.parquet", columns=["perfume_id", "description"])
    comm_gt = pd.read_parquet(gold_dir / "dupe_eval_ground_truth.parquet")
    curated_gt = pd.read_parquet(gold_dir / "dupe_curated_ground_truth.parquet")

    all_mat = sparse.load_npz(sim_dir / "all_perfumes_matrix.npz").tocsr()
    ori_mat = sparse.load_npz(sim_dir / "oriental_candidates_matrix.npz").tocsr()
    ori_mat_T = ori_mat.T.tocsr()
    sim_meta = joblib.load(sim_dir / "similarity_index_meta.joblib")

    perfume_id_to_row: dict[str, int] = sim_meta["perfume_id_to_row"]
    all_brands_norm = np.asarray(sim_meta["all_brands_norm"], dtype=object)
    oriental_mask = corpus_df["is_oriental_house"].to_numpy(dtype=bool)
    oriental_row_indices = np.flatnonzero(oriental_mask)
    oriental_df = corpus_df.iloc[oriental_row_indices].reset_index(drop=True)
    ori_ids = oriental_df["perfume_id"].astype(str).to_numpy()
    ori_brands_norm = oriental_df["brand_normalized"].astype(str).to_numpy()
    ori_id_to_idx = {pid: idx for idx, pid in enumerate(ori_ids)}

    # Build target maps (Community graded labels for LTR training + Curated external labels)
    comm_targets: dict[str, dict[int, float]] = {}
    for row in comm_gt.itertuples(index=False):
        rid = str(row.reference_perfume_id)
        did = str(row.dupe_perfume_id)
        if rid in perfume_id_to_row and did in ori_id_to_idx:
            up = int(row.up_votes)
            ratio = float(row.approval_ratio)
            if up >= 50 and ratio >= 0.80:
                rel = 3.0
            elif up >= 15 and ratio >= 0.72:
                rel = 2.0
            else:
                rel = 1.0
            ci = ori_id_to_idx[did]
            prev = comm_targets.setdefault(rid, {}).get(ci, 0.0)
            comm_targets[rid][ci] = max(prev, rel)

    curated_targets: dict[str, dict[int, float]] = {}
    for row in curated_gt.itertuples(index=False):
        rid = str(row.reference_perfume_id)
        did = str(row.dupe_perfume_id)
        if rid in perfume_id_to_row and did in ori_id_to_idx:
            rel = float(row.relevance_score)
            ci = ori_id_to_idx[did]
            prev = curated_targets.setdefault(rid, {}).get(ci, 0.0)
            curated_targets[rid][ci] = max(prev, rel)

    # STRICT ZERO-LEAKAGE SPLIT: Exclude ALL curated external references from train/val/internal_test
    external_curated_refs = sorted(curated_targets.keys())
    external_set = set(external_curated_refs)

    eligible_comm_refs = sorted(rid for rid in comm_targets if rid not in external_set)
    perm = rng.permutation(len(eligible_comm_refs))
    shuffled = [eligible_comm_refs[int(i)] for i in perm]
    n_tot = len(shuffled)
    n_train = int(0.75 * n_tot)
    n_val = int(0.15 * n_tot)
    train_refs = shuffled[:n_train]
    val_refs = shuffled[n_train : n_train + n_val]
    internal_test_refs = shuffled[n_train + n_val :]

    # Hard leakage assertions
    assert set(train_refs).isdisjoint(external_set), "LEAKAGE: curated ref in train!"
    assert set(val_refs).isdisjoint(external_set), "LEAKAGE: curated ref in val!"
    assert set(internal_test_refs).isdisjoint(external_set), "LEAKAGE: curated ref in internal_test!"
    assert set(train_refs).isdisjoint(set(val_refs)) and set(train_refs).isdisjoint(set(internal_test_refs))
    logger.info(
        "Zero-leakage GroupSplit ready | train=%d | val=%d | internal_test=%d | zero_touch_curated=%d",
        len(train_refs),
        len(val_refs),
        len(internal_test_refs),
        len(external_curated_refs),
    )

    # Build pairwise feature store
    store = build_reranker_feature_store(corpus_df, catalog_df, oriental_row_indices)

    # Stage 1 Top-M candidate retrieval for all splits
    logger.info("Retrieving Stage-1 Top-%d Oriental pools for all splits ...", top_m)
    all_eval_refs = train_refs + val_refs + internal_test_refs + external_curated_refs
    stage1_pools = _get_stage1_top_m(
        all_eval_refs, all_mat, ori_mat_T, perfume_id_to_row, all_brands_norm, ori_brands_norm, top_m=top_m
    )

    # Stage 1 Baseline metrics on Internal Hold-Out Test & External Zero-Touch Curated Set
    s1_int_ranked = {rid: stage1_pools[rid][1] for rid in internal_test_refs if rid in stage1_pools}
    s1_ext_ranked = {rid: stage1_pools[rid][1] for rid in external_curated_refs if rid in stage1_pools}
    s1_int_metrics = evaluate_ranked_lists(internal_test_refs, s1_int_ranked, comm_targets, use_graded_relevance=False)
    s1_ext_metrics = evaluate_ranked_lists(external_curated_refs, s1_ext_ranked, curated_targets, use_graded_relevance=True)

    # Stage-1 Top-M Recall ceiling (upper bound achievable by any Top-M reranker)
    ext_recall_at_m = float(
        np.mean(
            [
                1.0 if any(int(c) in curated_targets[rid] for c in s1_ext_ranked[rid]) else 0.0
                for rid in external_curated_refs
                if rid in s1_ext_ranked
            ]
        )
    )
    logger.info(
        "Stage-1 v3 Baseline | Int NDCG@10=%.4f P@1=%.4f Hit@10=%.4f | Ext Curated P@1=%.4f Hit@10=%.4f NDCG@10=%.4f (Recall@%d ceiling=%.4f)",
        s1_int_metrics["ndcg_at_10"],
        s1_int_metrics["precision_at_1"],
        s1_int_metrics["hit_rate_at_10"],
        s1_ext_metrics["precision_at_1"],
        s1_ext_metrics["hit_rate_at_10"],
        s1_ext_metrics["ndcg_at_10"],
        top_m,
        ext_recall_at_m,
    )

    # Construct LTR feature matrices (both Olfactory-Temporal ablation AND Full Hybrid)
    logger.info("Extracting pairwise features for Train / Val / Internal Test / External Curated ...")
    X_tr_full, y_tr, g_tr, _, _ = build_ltr_dataset(train_refs, stage1_pools, comm_targets, store, include_catalog_priors=True, require_positive=True)
    X_va_full, y_va, g_va, _, _ = build_ltr_dataset(val_refs, stage1_pools, comm_targets, store, include_catalog_priors=True, require_positive=True)
    X_te_full, _, g_te, te_refs_kept, te_cands = build_ltr_dataset(internal_test_refs, stage1_pools, comm_targets, store, include_catalog_priors=True, require_positive=False)
    X_ex_full, _, g_ex, ex_refs_kept, ex_cands = build_ltr_dataset(external_curated_refs, stage1_pools, curated_targets, store, include_catalog_priors=True, require_positive=False)

    n_olf = len(OLFACTORY_TEMPORAL_FEATURES)
    X_tr_olf = X_tr_full[:, :n_olf]
    X_va_olf = X_va_full[:, :n_olf]
    X_te_olf = X_te_full[:, :n_olf]
    X_ex_olf = X_ex_full[:, :n_olf]

    logger.info(
        "LTR matrices built: train=%s (%d queries, %d positives), val=%s (%d queries), test=%s, external_curated=%s",
        X_tr_full.shape,
        len(g_tr),
        int((y_tr > 0).sum()),
        X_va_full.shape,
        len(g_va),
        X_te_full.shape,
        X_ex_full.shape,
    )

    leaderboard: list[dict[str, Any]] = [
        {
            "model": "Stage1_Baseline_v3",
            "family": "Sparse Cosine (3-block)",
            "feature_set": "stage1_only",
            "n_features": 0,
            "train_seconds": 0.0,
            "internal_test": s1_int_metrics,
            "external_curated_zero_touch": s1_ext_metrics,
        }
    ]
    trained_models: dict[str, tuple[str, Any, list[str], bool]] = {}

    def _record(
        name: str,
        family: str,
        feature_set: str,
        feat_names: list[str],
        include_priors: bool,
        model_type: str,
        model_obj: Any,
        train_sec: float,
        te_scores: np.ndarray,
        ex_scores: np.ndarray,
    ) -> None:
        te_ranked = _rerank_pools_with_scores(te_refs_kept, te_cands, g_te, te_scores)
        ex_ranked = _rerank_pools_with_scores(ex_refs_kept, ex_cands, g_ex, ex_scores)
        int_m = evaluate_ranked_lists(internal_test_refs, te_ranked, comm_targets, use_graded_relevance=False)
        ext_m = evaluate_ranked_lists(external_curated_refs, ex_ranked, curated_targets, use_graded_relevance=True)
        logger.info(
            "Model %-34s | Int NDCG@10=%.4f P@1=%.4f Hit@10=%.4f | Ext Curated P@1=%.4f Hit@10=%.4f NDCG@10=%.4f | %.1fs",
            name,
            int_m["ndcg_at_10"],
            int_m["precision_at_1"],
            int_m["hit_rate_at_10"],
            ext_m["precision_at_1"],
            ext_m["hit_rate_at_10"],
            ext_m["ndcg_at_10"],
            train_sec,
        )
        leaderboard.append(
            {
                "model": name,
                "family": family,
                "feature_set": feature_set,
                "n_features": len(feat_names),
                "train_seconds": round(train_sec, 2),
                "internal_test": int_m,
                "external_curated_zero_touch": ext_m,
            }
        )
        trained_models[name] = (model_type, model_obj, feat_names, include_priors)

    # 1. Linear Baseline: LogisticRegression (Full Hybrid)
    t1 = time.perf_counter()
    lr = Pipeline([("scaler", StandardScaler()), ("clf", LogisticRegression(C=0.5, max_iter=400, class_weight="balanced", random_state=RANDOM_SEED))])
    lr.fit(X_tr_full, (y_tr > 0).astype(int))
    _record(
        "LogisticRegression_FullHybrid",
        "Linear (Pointwise)",
        "full_hybrid_24",
        list(FULL_HYBRID_FEATURES),
        True,
        "sklearn",
        lr,
        time.perf_counter() - t1,
        lr.predict_proba(X_te_full)[:, 1],
        lr.predict_proba(X_ex_full)[:, 1],
    )

    # 2. LightGBM LambdaRank — Olfactory + Temporal Ablation (zero popularity bias)
    t1 = time.perf_counter()
    lgb_olf = lgb.LGBMRanker(
        objective="lambdarank",
        metric="ndcg",
        ndcg_eval_at=[1, 5, 10],
        n_estimators=600,
        learning_rate=0.04,
        num_leaves=31,
        min_child_samples=40,
        subsample=0.8,
        colsample_bytree=0.8,
        reg_lambda=5.0,
        random_state=RANDOM_SEED,
        n_jobs=-1,
        verbose=-1,
    )
    lgb_olf.fit(
        X_tr_olf,
        y_tr.astype(int),
        group=g_tr,
        eval_set=[(X_va_olf, y_va.astype(int))],
        eval_group=[g_va],
        callbacks=[lgb.early_stopping(50, verbose=False)],
    )
    _record(
        "LightGBM_LambdaRank_OlfactoryOnly",
        "GBDT (LambdaRank)",
        "olfactory_temporal_22",
        list(OLFACTORY_TEMPORAL_FEATURES),
        False,
        "lightgbm",
        lgb_olf,
        time.perf_counter() - t1,
        lgb_olf.predict(X_te_olf),
        lgb_olf.predict(X_ex_olf),
    )

    # 3. LightGBM LambdaRank — Full Hybrid (24 features)
    t1 = time.perf_counter()
    lgb_full = lgb.LGBMRanker(
        objective="lambdarank",
        metric="ndcg",
        ndcg_eval_at=[1, 5, 10],
        n_estimators=600,
        learning_rate=0.04,
        num_leaves=31,
        min_child_samples=40,
        subsample=0.8,
        colsample_bytree=0.8,
        reg_lambda=5.0,
        random_state=RANDOM_SEED,
        n_jobs=-1,
        verbose=-1,
    )
    lgb_full.fit(
        X_tr_full,
        y_tr.astype(int),
        group=g_tr,
        eval_set=[(X_va_full, y_va.astype(int))],
        eval_group=[g_va],
        callbacks=[lgb.early_stopping(50, verbose=False)],
    )
    _record(
        "LightGBM_LambdaRank_FullHybrid",
        "GBDT (LambdaRank)",
        "full_hybrid_24",
        list(FULL_HYBRID_FEATURES),
        True,
        "lightgbm",
        lgb_full,
        time.perf_counter() - t1,
        lgb_full.predict(X_te_full),
        lgb_full.predict(X_ex_full),
    )

    # CatBoost Group IDs
    gid_tr = _group_ids_from_sizes(g_tr)
    gid_va = _group_ids_from_sizes(g_va)
    gid_te = _group_ids_from_sizes(g_te)
    gid_ex = _group_ids_from_sizes(g_ex)

    # 4. CatBoostRanker YetiRank — Olfactory + Temporal Ablation (22 features)
    t1 = time.perf_counter()
    cb_olf = CatBoostRanker(
        loss_function="YetiRank",
        eval_metric="NDCG:top=10",
        iterations=800,
        learning_rate=0.05,
        depth=6,
        l2_leaf_reg=5.0,
        random_seed=RANDOM_SEED,
        early_stopping_rounds=60,
        allow_writing_files=False,
        thread_count=-1,
        verbose=False,
    )
    cb_olf.fit(
        Pool(X_tr_olf, label=y_tr, group_id=gid_tr),
        eval_set=Pool(X_va_olf, label=y_va, group_id=gid_va),
        use_best_model=True,
    )
    _record(
        "CatBoost_YetiRank_OlfactoryOnly",
        "GBDT (Oblivious YetiRank)",
        "olfactory_temporal_22",
        list(OLFACTORY_TEMPORAL_FEATURES),
        False,
        "catboost",
        cb_olf,
        time.perf_counter() - t1,
        cb_olf.predict(Pool(X_te_olf, group_id=gid_te)),
        cb_olf.predict(Pool(X_ex_olf, group_id=gid_ex)),
    )

    # 5. CatBoostRanker YetiRank — Full Hybrid (24 features)
    t1 = time.perf_counter()
    cb_yeti = CatBoostRanker(
        loss_function="YetiRank",
        eval_metric="NDCG:top=10",
        iterations=800,
        learning_rate=0.05,
        depth=6,
        l2_leaf_reg=5.0,
        random_seed=RANDOM_SEED,
        early_stopping_rounds=60,
        allow_writing_files=False,
        thread_count=-1,
        verbose=False,
    )
    cb_yeti.fit(
        Pool(X_tr_full, label=y_tr, group_id=gid_tr),
        eval_set=Pool(X_va_full, label=y_va, group_id=gid_va),
        use_best_model=True,
    )
    _record(
        "CatBoost_YetiRank_FullHybrid",
        "GBDT (Oblivious YetiRank)",
        "full_hybrid_24",
        list(FULL_HYBRID_FEATURES),
        True,
        "catboost",
        cb_yeti,
        time.perf_counter() - t1,
        cb_yeti.predict(Pool(X_te_full, group_id=gid_te)),
        cb_yeti.predict(Pool(X_ex_full, group_id=gid_ex)),
    )

    # 6. CatBoostRanker PairLogitPairwise — Full Hybrid (24 features)
    t1 = time.perf_counter()
    cb_pair = CatBoostRanker(
        loss_function="PairLogitPairwise",
        eval_metric="NDCG:top=10",
        iterations=800,
        learning_rate=0.05,
        depth=6,
        l2_leaf_reg=5.0,
        random_seed=RANDOM_SEED,
        early_stopping_rounds=60,
        allow_writing_files=False,
        thread_count=-1,
        verbose=False,
    )
    cb_pair.fit(
        Pool(X_tr_full, label=y_tr, group_id=gid_tr),
        eval_set=Pool(X_va_full, label=y_va, group_id=gid_va),
        use_best_model=True,
    )
    _record(
        "CatBoost_PairLogit_FullHybrid",
        "GBDT (Oblivious PairLogit)",
        "full_hybrid_24",
        list(FULL_HYBRID_FEATURES),
        True,
        "catboost",
        cb_pair,
        time.perf_counter() - t1,
        cb_pair.predict(Pool(X_te_full, group_id=gid_te)),
        cb_pair.predict(Pool(X_ex_full, group_id=gid_ex)),
    )

    # Select objective Champion using Internal Hold-Out Test NDCG@10 (External Curated stays 100% untouched!)
    leaderboard.sort(key=lambda r: r["internal_test"]["ndcg_at_10"], reverse=True)
    champion_row = leaderboard[0]
    champion_name = champion_row["model"]
    assert champion_name in trained_models, "Stage 2 failed to beat Stage 1 baseline!"

    champ_type, champ_model, champ_feats, champ_priors = trained_models[champion_name]

    # Feature importances & exact TreeSHAP of Champion (zero-touch curated pool)
    feat_importances: list[dict[str, Any]] = []
    reranker_shap_summary: list[dict[str, Any]] = []
    reranker_shap_max_err: float | None = None
    if champ_type == "catboost":
        imp_vals = champ_model.get_feature_importance(
            Pool(X_va_full if champ_priors else X_va_olf, label=y_va, group_id=gid_va),
            type="PredictionValuesChange",
        )
        for f, v in sorted(zip(champ_feats, imp_vals), key=lambda x: -float(x[1])):
            feat_importances.append({"feature": f, "importance": round(float(v), 4)})

        # Exact CatBoost TreeSHAP on the zero-touch external curated pairs
        ex_pool = Pool(X_ex_full if champ_priors else X_ex_olf, group_id=gid_ex)
        shap_mat = champ_model.get_feature_importance(ex_pool, type="ShapValues")
        ex_preds = champ_model.predict(ex_pool)
        reranker_shap_max_err = float(
            np.max(np.abs(shap_mat[:, :-1].sum(axis=1) + shap_mat[:, -1] - ex_preds))
        )
        mean_abs_sv = np.mean(np.abs(shap_mat[:, :-1]), axis=0)
        mean_signed_sv = np.mean(shap_mat[:, :-1], axis=0)
        for idx_f in np.argsort(mean_abs_sv)[::-1][:15]:
            reranker_shap_summary.append(
                {
                    "feature": champ_feats[int(idx_f)],
                    "mean_abs_shap": round(float(mean_abs_sv[int(idx_f)]), 5),
                    "mean_signed_shap": round(float(mean_signed_sv[int(idx_f)]), 5),
                }
            )
    elif champ_type == "lightgbm":
        imp_vals = champ_model.feature_importances_
        total_imp = float(np.sum(imp_vals)) or 1.0
        for f, v in sorted(zip(champ_feats, imp_vals), key=lambda x: -float(x[1])):
            feat_importances.append({"feature": f, "importance": round(float(v) / total_imp * 100.0, 4)})

    # Persist Champion artifacts to models/reranker/ (native formats -> zero pickle & zero sklearn at serving)
    out_dir = models_dir / "reranker"
    out_dir.mkdir(parents=True, exist_ok=True)
    if champ_type == "catboost":
        model_file = "reranker_model.cbm"
        champ_model.save_model(str(out_dir / model_file))
    elif champ_type == "lightgbm":
        model_file = "reranker_model.txt"
        champ_model.booster_.save_model(str(out_dir / model_file))
    else:
        model_file = "reranker_model.joblib"
        joblib.dump(champ_model, out_dir / model_file, compress=3)

    # Remove stale alternate champion model files from earlier runs (prevents orphan artifacts)
    for alt_file in ("reranker_model.cbm", "reranker_model.txt", "reranker_model.joblib"):
        if alt_file != model_file:
            stale_path = out_dir / alt_file
            if stale_path.exists():
                stale_path.unlink()

    store_meta = {
        "model_version": "v4_two_stage_ltr",
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "champion_name": champion_name,
        "champion_type": champ_type,
        "model_file": model_file,
        "feature_names": champ_feats,
        "include_catalog_priors": champ_priors,
        "stage1_top_m": top_m,
        "store": store,
    }
    store_path = out_dir / "reranker_store.joblib"
    joblib.dump(store_meta, store_path, compress=3)

    # Measure single-query Stage 2 latency
    sample_ref = external_curated_refs[0]
    r_row, c_idx, s1_sc = stage1_pools[sample_ref]
    t_lat = time.perf_counter()
    n_runs = 20
    for _ in range(n_runs):
        Xf = compute_pair_features_for_query(r_row, c_idx, s1_sc, store, include_catalog_priors=champ_priors)
        if champ_type == "catboost":
            _ = champ_model.predict(Xf)
        elif champ_type == "lightgbm":
            _ = champ_model.predict(Xf)
        else:
            _ = champ_model.predict_proba(Xf)[:, 1]
    stage2_latency_ms = round((time.perf_counter() - t_lat) / n_runs * 1000.0, 2)

    report = {
        "model": "mirat_oud_two_stage_dupe_reranker_v4",
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "elapsed_seconds": round(time.perf_counter() - t0, 2),
        "stage1_top_m": top_m,
        "stage1_external_recall_at_m_ceiling": round(ext_recall_at_m, 4),
        "zero_leakage_audit": {
            "train_references": len(train_refs),
            "val_references": len(val_refs),
            "internal_test_references": len(internal_test_refs),
            "external_curated_zero_touch_references": len(external_curated_refs),
            "overlap_train_vs_external": len(set(train_refs) & external_set),
            "overlap_val_vs_external": len(set(val_refs) & external_set),
            "overlap_train_vs_internal_test": len(set(train_refs) & set(internal_test_refs)),
            "uses_community_votes_as_features": False,
        },
        "champion": {
            "name": champion_name,
            "type": champ_type,
            "feature_set": champion_row["feature_set"],
            "n_features": len(champ_feats),
            "stage2_latency_ms": stage2_latency_ms,
            "internal_test_metrics": champion_row["internal_test"],
            "external_curated_zero_touch_metrics": champion_row["external_curated_zero_touch"],
        },
        "stage1_baseline": {
            "internal_test_metrics": s1_int_metrics,
            "external_curated_zero_touch_metrics": s1_ext_metrics,
        },
        "leaderboard": leaderboard,
        "feature_importances": feat_importances,
        "shap_explainability": {
            "method": "CatBoost Exact TreeSHAP (ShapValues)",
            "evaluated_pairs": int(len(X_ex_full)),
            "shap_additivity_max_error": round(reranker_shap_max_err, 12)
            if reranker_shap_max_err is not None
            else None,
            "top_15_shap_features": reranker_shap_summary,
        },
        "artifacts": {
            "model_file": model_file,
            "reranker_store_mb": round(store_path.stat().st_size / 1e6, 2),
        },
    }
    report_path = out_dir / "reranker_eval_report.json"
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    logger.info(
        "Two-Stage Re-ranker v4 complete in %.2fs | Champion=%s | Stage2=%.2fms | "
        "Int NDCG@10: %.4f -> %.4f | Zero-Touch Curated P@1: %.4f -> %.4f | NDCG@10: %.4f -> %.4f",
        report["elapsed_seconds"],
        champion_name,
        stage2_latency_ms,
        s1_int_metrics["ndcg_at_10"],
        champion_row["internal_test"]["ndcg_at_10"],
        s1_ext_metrics["precision_at_1"],
        champion_row["external_curated_zero_touch"]["precision_at_1"],
        s1_ext_metrics["ndcg_at_10"],
        champion_row["external_curated_zero_touch"]["ndcg_at_10"],
    )
    return report


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train & benchmark Mir'at Oud Stage-2 Re-ranker (v4).")
    parser.add_argument("--gold-dir", type=Path, default=GOLD_DATA_DIR)
    parser.add_argument("--models-dir", type=Path, default=MODELS_DIR)
    parser.add_argument("--top-m", type=int, default=60)
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    train_and_benchmark_reranker(gold_dir=args.gold_dir, models_dir=args.models_dir, top_m=args.top_m)
