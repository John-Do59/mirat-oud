"""Model 1 — Oriental Dupe & Similarity Engine (Pyramid-Weighted TF-IDF + Cosine k-NN).

Reads:
  - data/gold/similarity_corpus.parquet
  - data/gold/dupe_eval_ground_truth.parquet

Trains & benchmarks multiple weighting configurations objectively on the
community ground-truth pairs (Recall@5, Recall@10, Recall@20, NDCG@10, MRR),
then exports the winning sparse L2-normalized index for ultra-fast serving
in `services/ml-service`.

Writes to `models/similarity/`:
  - all_perfumes_matrix.npz        (137k x V L2-normalized CSR matrix)
  - oriental_candidates_matrix.npz (~7.7k x V L2-normalized CSR matrix)
  - similarity_index_meta.joblib   (ID maps, oriental candidate metadata, vocab, IDF)
  - similarity_eval_report.json    (benchmark table + qualitative sanity checks)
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

import joblib
import numpy as np
import pandas as pd
from scipy import sparse
from sklearn.preprocessing import normalize

from config import GOLD_DATA_DIR, MODELS_DIR, PYRAMID_WEIGHTS, RANDOM_SEED
from features import compute_accord_weights, compute_pyramid_note_weights, parse_json_dict

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.train_similarity")


def build_feature_matrices(
    corpus_df: pd.DataFrame,
    min_note_df: int = 3,
    min_accord_df: int = 5,
) -> tuple[
    sparse.csr_matrix,
    sparse.csr_matrix,
    sparse.csr_matrix,
    dict[str, object],
]:
    """Construct separate raw-weighted CSR matrices for Notes, Accords, and Metadata.

    Keeping them separated allows ultra-fast hyperparameter sweeps over the
    combination weights `(w_notes, w_accords, w_meta)` and sublinear TF scaling.
    """
    n_docs = len(corpus_df)
    logger.info("Extracting pyramid-weighted notes and accords for %d perfumes ...", n_docs)

    note_dicts: list[dict[str, float]] = []
    accord_dicts: list[dict[str, float]] = []
    note_df_counter: Counter[str] = Counter()
    accord_df_counter: Counter[str] = Counter()

    for row in corpus_df.itertuples(index=False):
        n_w, _ = compute_pyramid_note_weights(
            parse_json_dict(row.top_notes_json),
            parse_json_dict(row.middle_notes_json),
            parse_json_dict(row.base_notes_json),
            parse_json_dict(row.flat_notes_json),
            notes_voted=bool(row.notes_voted),
            pyramid_weights=PYRAMID_WEIGHTS,
        )
        a_w = compute_accord_weights(parse_json_dict(row.accords_json))
        note_dicts.append(n_w)
        accord_dicts.append(a_w)
        note_df_counter.update(n_w.keys())
        accord_df_counter.update(a_w.keys())

    # Filter ultra-rare typos / singletons
    note_vocab = sorted(k for k, cnt in note_df_counter.items() if cnt >= min_note_df)
    accord_vocab = sorted(k for k, cnt in accord_df_counter.items() if cnt >= min_accord_df)
    note_to_idx = {k: i for i, k in enumerate(note_vocab)}
    accord_to_idx = {k: i for i, k in enumerate(accord_vocab)}

    # Smooth IDF: log((N + 1) / (df + 1)) + 1.0
    note_idf = np.array(
        [math.log((n_docs + 1.0) / (note_df_counter[k] + 1.0)) + 1.0 for k in note_vocab],
        dtype=np.float32,
    )
    accord_idf = np.array(
        [math.log((n_docs + 1.0) / (accord_df_counter[k] + 1.0)) + 1.0 for k in accord_vocab],
        dtype=np.float32,
    )

    # Build sparse note matrix
    n_rows, n_cols, n_vals = [], [], []
    for doc_i, n_w in enumerate(note_dicts):
        for slug, w in n_w.items():
            col_j = note_to_idx.get(slug)
            if col_j is not None and w > 0.0:
                n_rows.append(doc_i)
                n_cols.append(col_j)
                n_vals.append(w)
    notes_csr = sparse.csr_matrix(
        (np.array(n_vals, dtype=np.float32), (n_rows, n_cols)),
        shape=(n_docs, len(note_vocab)),
        dtype=np.float32,
    )

    # Build sparse accord matrix
    a_rows, a_cols, a_vals = [], [], []
    for doc_i, a_w in enumerate(accord_dicts):
        for acc, w in a_w.items():
            col_j = accord_to_idx.get(acc)
            if col_j is not None and w > 0.0:
                a_rows.append(doc_i)
                a_cols.append(col_j)
                a_vals.append(w)
    accords_csr = sparse.csr_matrix(
        (np.array(a_vals, dtype=np.float32), (a_rows, a_cols)),
        shape=(n_docs, len(accord_vocab)),
        dtype=np.float32,
    )

    # Build lightweight gender + olfactory_family one-hot metadata matrix
    genders = ["male", "female", "unisex"]
    families = sorted(corpus_df["olfactory_family"].dropna().unique().tolist())
    meta_vocab = [f"gender:{g}" for g in genders] + [f"family:{f}" for f in families]
    meta_to_idx = {k: i for i, k in enumerate(meta_vocab)}
    m_rows, m_cols, m_vals = [], [], []
    for doc_i, row in enumerate(corpus_df.itertuples(index=False)):
        g_key = f"gender:{str(row.gender).lower()}"
        if g_key in meta_to_idx:
            m_rows.append(doc_i)
            m_cols.append(meta_to_idx[g_key])
            m_vals.append(1.0)
        f_key = f"family:{row.olfactory_family}"
        if f_key in meta_to_idx:
            m_rows.append(doc_i)
            m_cols.append(meta_to_idx[f_key])
            m_vals.append(1.0)
    meta_csr = sparse.csr_matrix(
        (np.array(m_vals, dtype=np.float32), (m_rows, m_cols)),
        shape=(n_docs, len(meta_vocab)),
        dtype=np.float32,
    )

    vocab_bundle = {
        "note_vocab": note_vocab,
        "accord_vocab": accord_vocab,
        "meta_vocab": meta_vocab,
        "note_idf": note_idf,
        "accord_idf": accord_idf,
    }
    logger.info(
        "Built raw feature matrices: notes=%s (nnz=%d), accords=%s (nnz=%d), meta=%s",
        notes_csr.shape,
        notes_csr.nnz,
        accords_csr.shape,
        accords_csr.nnz,
        meta_csr.shape,
    )
    return notes_csr, accords_csr, meta_csr, vocab_bundle


def combine_and_normalize_spaces(
    notes_csr: sparse.csr_matrix,
    accords_csr: sparse.csr_matrix,
    meta_csr: sparse.csr_matrix,
    note_idf: np.ndarray,
    accord_idf: np.ndarray,
    w_notes: float,
    w_accords: float,
    w_meta: float,
    use_idf: bool = True,
    sublinear_notes: bool = True,
) -> sparse.csr_matrix:
    """Combine L2-normalized note, accord, and metadata blocks into a single unit-norm matrix."""
    blocks = []

    if w_notes > 0.0:
        n_mat = notes_csr.copy()
        if sublinear_notes:
            n_mat.data = np.log1p(n_mat.data * 3.0)
        if use_idf:
            n_mat = n_mat @ sparse.diags(note_idf)
        n_mat = normalize(n_mat, norm="l2", axis=1) * np.float32(w_notes)
        blocks.append(n_mat)

    if w_accords > 0.0:
        a_mat = accords_csr.copy()
        if use_idf:
            a_mat = a_mat @ sparse.diags(accord_idf)
        a_mat = normalize(a_mat, norm="l2", axis=1) * np.float32(w_accords)
        blocks.append(a_mat)

    if w_meta > 0.0:
        m_mat = normalize(meta_csr, norm="l2", axis=1) * np.float32(w_meta)
        blocks.append(m_mat)

    combined = sparse.hstack(blocks, format="csr", dtype=np.float32)
    return normalize(combined, norm="l2", axis=1)


def evaluate_dupe_retrieval(
    all_matrix: sparse.csr_matrix,
    oriental_matrix: sparse.csr_matrix,
    perfume_id_to_row: dict[str, int],
    oriental_perfume_ids: np.ndarray,
    oriental_brands_norm: np.ndarray,
    all_brands_norm: np.ndarray,
    gt_df: pd.DataFrame,
    k_values: tuple[int, ...] = (5, 10, 20),
    batch_size: int = 512,
) -> dict[str, float]:
    """Evaluate Recall@K, MRR, and NDCG@10 on community-validated reference -> oriental dupe pairs."""
    # Map reference_perfume_id -> set of valid oriental dupe IDs present in corpus
    oriental_id_to_cand_idx = {pid: idx for idx, pid in enumerate(oriental_perfume_ids)}

    ref_to_targets: dict[str, set[int]] = {}
    for row in gt_df.itertuples(index=False):
        ref_id = str(row.reference_perfume_id)
        dupe_id = str(row.dupe_perfume_id)
        if ref_id in perfume_id_to_row and dupe_id in oriental_id_to_cand_idx:
            ref_to_targets.setdefault(ref_id, set()).add(oriental_id_to_cand_idx[dupe_id])

    ref_ids = sorted(ref_to_targets.keys())
    max_k = max(k_values)

    recalls = {k: [] for k in k_values}
    hit_rates = {k: [] for k in k_values}
    mrr_scores: list[float] = []
    ndcg10_scores: list[float] = []

    oriental_T = oriental_matrix.T.tocsr()

    for start in range(0, len(ref_ids), batch_size):
        batch_refs = ref_ids[start : start + batch_size]
        batch_rows = [perfume_id_to_row[rid] for rid in batch_refs]
        sims = (all_matrix[batch_rows] @ oriental_T).toarray()

        for b_idx, rid in enumerate(batch_refs):
            ref_row = batch_rows[b_idx]
            ref_brand = all_brands_norm[ref_row]
            row_sims = sims[b_idx]

            # Exclude exact self and same-brand flankers (matching production dupe behavior)
            same_brand_mask = oriental_brands_norm == ref_brand
            row_sims[same_brand_mask] = -1.0

            # Fast top-K selection via argpartition
            top_idx = np.argpartition(row_sims, -max_k)[-max_k:]
            top_idx = top_idx[np.argsort(row_sims[top_idx])[::-1]]

            targets = ref_to_targets[rid]
            n_targets = len(targets)

            # Recall@K and HitRate@K
            for k in k_values:
                hits = sum(1 for cand in top_idx[:k] if int(cand) in targets)
                recalls[k].append(hits / n_targets)
                hit_rates[k].append(1.0 if hits > 0 else 0.0)

            # MRR (within top max_k)
            rr = 0.0
            for rank, cand in enumerate(top_idx, start=1):
                if int(cand) in targets:
                    rr = 1.0 / rank
                    break
            mrr_scores.append(rr)

            # NDCG@10
            dcg = sum(
                1.0 / math.log2(rank + 1)
                for rank, cand in enumerate(top_idx[:10], start=1)
                if int(cand) in targets
            )
            ideal_hits = min(10, n_targets)
            idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, ideal_hits + 1))
            ndcg10_scores.append(dcg / idcg if idcg > 0 else 0.0)

    metrics = {
        "evaluated_references": len(ref_ids),
        "mrr_at_20": round(float(np.mean(mrr_scores)), 4),
        "ndcg_at_10": round(float(np.mean(ndcg10_scores)), 4),
    }
    for k in k_values:
        metrics[f"recall_at_{k}"] = round(float(np.mean(recalls[k])), 4)
        metrics[f"hit_rate_at_{k}"] = round(float(np.mean(hit_rates[k])), 4)
    return metrics


def get_qualitative_examples(
    corpus_df: pd.DataFrame,
    all_matrix: sparse.csr_matrix,
    oriental_matrix: sparse.csr_matrix,
    oriental_df: pd.DataFrame,
    queries: list[tuple[str, str]],
    top_k: int = 5,
) -> list[dict[str, object]]:
    """Run iconic reference fragrances through the trained index for human inspection."""
    examples: list[dict[str, object]] = []
    oriental_T = oriental_matrix.T.tocsr()
    oriental_brands = oriental_df["brand_normalized"].to_numpy()

    for brand_q, name_q in queries:
        matches = corpus_df[
            (corpus_df["brand"].str.lower() == brand_q.lower())
            & (corpus_df["name"].str.lower() == name_q.lower())
        ]
        if matches.empty:
            continue
        ref = matches.iloc[0]
        ref_idx = int(ref.name)
        ref_brand_norm = str(ref["brand_normalized"])
        ref_notes = set(ref["all_note_names"])

        sims = (all_matrix[ref_idx] @ oriental_T).toarray().ravel()
        sims[oriental_brands == ref_brand_norm] = -1.0
        top_idx = np.argpartition(sims, -top_k)[-top_k:]
        top_idx = top_idx[np.argsort(sims[top_idx])[::-1]]

        dupes_out = []
        for c_idx in top_idx:
            cand = oriental_df.iloc[int(c_idx)]
            shared = sorted(ref_notes.intersection(set(cand["all_note_names"])))
            dupes_out.append(
                {
                    "perfume_id": str(cand["perfume_id"]),
                    "brand": str(cand["brand"]),
                    "name": str(cand["name"]),
                    "similarity_score": round(float(sims[int(c_idx)]), 4),
                    "shared_notes_count": len(shared),
                    "shared_notes_sample": shared[:6],
                }
            )
        examples.append(
            {
                "reference": f"{ref['brand']} — {ref['name']} (id={ref['perfume_id']})",
                "top_oriental_dupes": dupes_out,
            }
        )
    return examples


def train_and_export_similarity(
    gold_dir: Path = GOLD_DATA_DIR,
    models_dir: Path = MODELS_DIR,
) -> dict[str, object]:
    """Train, benchmark, and persist the Mir'at Oud Oriental Dupe similarity index."""
    t0 = time.perf_counter()
    np.random.seed(RANDOM_SEED)

    corpus_path = gold_dir / "similarity_corpus.parquet"
    gt_path = gold_dir / "dupe_eval_ground_truth.parquet"
    if not corpus_path.exists():
        raise FileNotFoundError(f"Missing Gold similarity corpus: {corpus_path}")

    corpus_df = pd.read_parquet(corpus_path).reset_index(drop=True)
    gt_df = pd.read_parquet(gt_path) if gt_path.exists() else pd.DataFrame()

    notes_csr, accords_csr, meta_csr, vocab_bundle = build_feature_matrices(corpus_df)

    oriental_mask = corpus_df["is_oriental_house"].to_numpy(dtype=bool)
    oriental_row_indices = np.flatnonzero(oriental_mask)
    oriental_df = corpus_df.iloc[oriental_row_indices].reset_index(drop=True)

    perfume_id_to_row = {
        str(pid): idx for idx, pid in enumerate(corpus_df["perfume_id"].to_numpy())
    }
    oriental_perfume_ids = oriental_df["perfume_id"].astype(str).to_numpy()
    oriental_brands_norm = oriental_df["brand_normalized"].astype(str).to_numpy()
    all_brands_norm = corpus_df["brand_normalized"].astype(str).to_numpy()

    # Systematic comparison of weighting configurations on community ground truth
    candidate_configs = [
        {"name": "notes_only_tfidf", "w_notes": 1.0, "w_accords": 0.0, "w_meta": 0.0, "use_idf": True, "sublinear_notes": True},
        {"name": "accords_only_tfidf", "w_notes": 0.0, "w_accords": 1.0, "w_meta": 0.0, "use_idf": True, "sublinear_notes": True},
        {"name": "hybrid_70_30", "w_notes": 0.70, "w_accords": 0.30, "w_meta": 0.0, "use_idf": True, "sublinear_notes": True},
        {"name": "hybrid_60_40", "w_notes": 0.60, "w_accords": 0.40, "w_meta": 0.0, "use_idf": True, "sublinear_notes": True},
        {"name": "hybrid_50_50", "w_notes": 0.50, "w_accords": 0.50, "w_meta": 0.0, "use_idf": True, "sublinear_notes": True},
        {"name": "hybrid_45_55", "w_notes": 0.45, "w_accords": 0.55, "w_meta": 0.0, "use_idf": True, "sublinear_notes": True},
        {"name": "hybrid_40_60", "w_notes": 0.40, "w_accords": 0.60, "w_meta": 0.0, "use_idf": True, "sublinear_notes": True},
        {"name": "hybrid_55_45_meta05", "w_notes": 0.55, "w_accords": 0.45, "w_meta": 0.05, "use_idf": True, "sublinear_notes": True},
        {"name": "hybrid_50_50_no_idf", "w_notes": 0.50, "w_accords": 0.50, "w_meta": 0.0, "use_idf": False, "sublinear_notes": True},
    ]

    benchmark_results: list[dict[str, object]] = []
    best_cfg: dict[str, object] | None = None
    best_score = -1.0
    best_all_mat: sparse.csr_matrix | None = None

    for cfg in candidate_configs:
        all_mat = combine_and_normalize_spaces(
            notes_csr=notes_csr,
            accords_csr=accords_csr,
            meta_csr=meta_csr,
            note_idf=vocab_bundle["note_idf"],
            accord_idf=vocab_bundle["accord_idf"],
            w_notes=cfg["w_notes"],
            w_accords=cfg["w_accords"],
            w_meta=cfg["w_meta"],
            use_idf=cfg["use_idf"],
            sublinear_notes=cfg["sublinear_notes"],
        )
        oriental_mat = all_mat[oriental_row_indices]

        metrics = (
            evaluate_dupe_retrieval(
                all_matrix=all_mat,
                oriental_matrix=oriental_mat,
                perfume_id_to_row=perfume_id_to_row,
                oriental_perfume_ids=oriental_perfume_ids,
                oriental_brands_norm=oriental_brands_norm,
                all_brands_norm=all_brands_norm,
                gt_df=gt_df,
            )
            if len(gt_df) > 0
            else {}
        )
        logger.info(
            "Config %-22s | Recall@5=%.4f | Recall@10=%.4f | Recall@20=%.4f | NDCG@10=%.4f | MRR@20=%.4f",
            cfg["name"],
            metrics.get("recall_at_5", 0.0),
            metrics.get("recall_at_10", 0.0),
            metrics.get("recall_at_20", 0.0),
            metrics.get("ndcg_at_10", 0.0),
            metrics.get("mrr_at_20", 0.0),
        )
        benchmark_results.append({"config": cfg, "metrics": metrics})

        score = metrics.get("ndcg_at_10", 0.0)
        if score > best_score:
            best_score = score
            best_cfg = cfg
            best_all_mat = all_mat

    assert best_cfg is not None and best_all_mat is not None
    best_oriental_mat = best_all_mat[oriental_row_indices]

    # Qualitative sanity checks on iconic designer/niche benchmarks
    iconic_queries = [
        ("Creed", "Aventus"),
        ("Dior", "Sauvage Elixir"),
        ("Parfums de Marly", "Althaïr"),
        ("Initio Parfums Prives", "Oud for Greatness"),
        ("Giardini Di Toscana", "Bianco Latte"),
        ("Parfums de Marly", "Layton"),
        ("Jean Paul Gaultier", "Ultra Male"),
    ]
    qualitative = get_qualitative_examples(
        corpus_df=corpus_df,
        all_matrix=best_all_mat,
        oriental_matrix=best_oriental_mat,
        oriental_df=oriental_df,
        queries=iconic_queries,
        top_k=5,
    )

    # Persist artifacts for ml-service
    out_dir = models_dir / "similarity"
    out_dir.mkdir(parents=True, exist_ok=True)

    all_mat_path = out_dir / "all_perfumes_matrix.npz"
    ori_mat_path = out_dir / "oriental_candidates_matrix.npz"
    meta_path = out_dir / "similarity_index_meta.joblib"
    report_path = out_dir / "similarity_eval_report.json"

    sparse.save_npz(all_mat_path, best_all_mat, compressed=True)
    sparse.save_npz(ori_mat_path, best_oriental_mat, compressed=True)

    index_meta = {
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "best_config": best_cfg,
        "pyramid_weights": PYRAMID_WEIGHTS,
        "perfume_id_to_row": perfume_id_to_row,
        "all_brands_norm": all_brands_norm,
        "all_notes_list": [list(notes) for notes in corpus_df["all_note_names"]],
        "all_accords_list": [list(acc) for acc in corpus_df["accord_names"]],
        "oriental_candidates": oriental_df[
            [
                "perfume_id",
                "slug",
                "name",
                "brand",
                "brand_normalized",
                "year",
                "gender",
                "concentration_type",
                "olfactory_family",
                "rating_score",
                "rating_votes",
                "longevity_score",
                "sillage_score",
                "popularity_magnitude",
                "all_note_names",
                "accord_names",
            ]
        ].to_dict(orient="records"),
        "vocab": vocab_bundle,
    }
    joblib.dump(index_meta, meta_path, compress=3)

    best_metrics = next(
        r["metrics"] for r in benchmark_results if r["config"]["name"] == best_cfg["name"]
    )
    report = {
        "model": "oriental_dupe_similarity_engine",
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "elapsed_seconds": round(time.perf_counter() - t0, 2),
        "corpus_size": int(len(corpus_df)),
        "oriental_candidates_count": int(len(oriental_df)),
        "feature_dimensions": {
            "total": int(best_all_mat.shape[1]),
            "notes": len(vocab_bundle["note_vocab"]),
            "accords": len(vocab_bundle["accord_vocab"]),
            "meta": len(vocab_bundle["meta_vocab"]),
        },
        "winning_config": best_cfg,
        "winning_metrics": best_metrics,
        "benchmark_comparison": benchmark_results,
        "qualitative_examples": qualitative,
        "artifacts": {
            "all_perfumes_matrix_mb": round(all_mat_path.stat().st_size / 1e6, 2),
            "oriental_candidates_matrix_mb": round(ori_mat_path.stat().st_size / 1e6, 2),
            "similarity_index_meta_mb": round(meta_path.stat().st_size / 1e6, 2),
        },
    }
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    logger.info(
        "Similarity engine complete in %.2fs | Winner=%s (NDCG@10=%.4f, Recall@10=%.4f, HitRate@10=%.4f) -> %s",
        report["elapsed_seconds"],
        best_cfg["name"],
        best_metrics.get("ndcg_at_10", 0.0),
        best_metrics.get("recall_at_10", 0.0),
        best_metrics.get("hit_rate_at_10", 0.0),
        out_dir,
    )
    return report


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train and benchmark the Oriental Dupe similarity engine.")
    parser.add_argument("--gold-dir", type=Path, default=GOLD_DATA_DIR)
    parser.add_argument("--models-dir", type=Path, default=MODELS_DIR)
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    train_and_export_similarity(gold_dir=args.gold_dir, models_dir=args.models_dir)
