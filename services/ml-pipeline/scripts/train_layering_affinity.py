"""Step 3 / Model 3: Unsupervised Olfactory Layering Affinity Model (NPMI).

Learns a statistically grounded Normalized Pointwise Mutual Information (NPMI)
co-occurrence model over the 45 canonical olfactory concepts and top accords
from high-confidence Gold catalog fragrances (`rating_score >= 3.8`,
`rating_votes >= 20`).

Mathematical formulation (Bouma, 2009):
    PMI(a, b)  = log2( P(a, b) / (P(a) * P(b)) )
    NPMI(a, b) = PMI(a, b) / (-log2( P(a, b) ))  in [-1, +1]

Positive NPMI indicates statistically proven olfactory synergy (e.g. Oud + Rose,
Vanilla + Cinnamon); negative NPMI indicates rare/clashing pairings.
Exports a lightweight JSON artifact (`models/layering_v1/affinity_matrix.json`)
consumed by `ml-service` for real-time Oriental Layering Simulation alongside
counterfactual CatBoost + TreeSHAP inference.
"""

from __future__ import annotations

import json
import logging
import math
import time
from collections import Counter
from datetime import datetime, timezone
from itertools import combinations
from pathlib import Path
from typing import Any

import duckdb
import numpy as np
from sklearn.decomposition import TruncatedSVD
from sklearn.metrics import average_precision_score, roc_auc_score

from config import DUCKDB_PATH, MODELS_DIR, NOTES_TAXONOMY_PATH, RANDOM_SEED
from taxonomy import load_taxonomy

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.train_layering_affinity")

LAYERING_MODEL_DIR = MODELS_DIR / "layering_v1"
AFFINITY_ARTIFACT_PATH = LAYERING_MODEL_DIR / "affinity_matrix.json"
METRICS_ARTIFACT_PATH = LAYERING_MODEL_DIR / "metrics.json"
BENCHMARK_ARTIFACT_PATH = LAYERING_MODEL_DIR / "benchmark_report.json"

MIN_RATING_SCORE = 3.8
MIN_RATING_VOTES = 20
MIN_ACCORD_SUPPORT = 80
SMOOTHING_ALPHA = 1.0


def compute_npmi_matrix(
    baskets: list[tuple[list[str], float]],
    vocabulary: list[str],
    *,
    alpha: float = SMOOTHING_ALPHA,
) -> tuple[dict[str, dict[str, float]], dict[str, int], dict[tuple[str, str], tuple[int, float]]]:
    """Compute smoothed symmetric NPMI matrix in [-1, +1] over item baskets.

    Args:
        baskets: List of `(items, rating_score)` tuples (unique items per perfume).
        vocabulary: Ordered list of canonical item IDs to include.
        alpha: Laplace smoothing pseudo-count (prevents log(0) on rare pairs).

    Returns:
        `(npmi_matrix, single_counts, pair_stats)` where `pair_stats[(a, b)] = (count, mean_rating)`.
    """
    vocab_set = set(vocabulary)
    n_docs = len(baskets)
    if n_docs == 0:
        return {k: {} for k in vocabulary}, {}, {}

    single_counts: Counter[str] = Counter()
    pair_counts: Counter[tuple[str, str]] = Counter()
    pair_rating_sums: Counter[tuple[str, str]] = Counter()

    for items, rating in baskets:
        filtered = sorted({x for x in items if x in vocab_set})
        if not filtered:
            continue
        for item in filtered:
            single_counts[item] += 1
        for a, b in combinations(filtered, 2):
            pair_counts[(a, b)] += 1
            pair_rating_sums[(a, b)] += rating

    denom = n_docs + 2.0 * alpha
    npmi: dict[str, dict[str, float]] = {k: {} for k in vocabulary}
    pair_stats: dict[tuple[str, str], tuple[int, float]] = {}

    for i, a in enumerate(vocabulary):
        pa = (single_counts[a] + alpha) / denom
        npmi[a][a] = 1.0
        for b in vocabulary[i + 1 :]:
            pb = (single_counts[b] + alpha) / denom
            pair_key = (a, b) if a < b else (b, a)
            cnt = pair_counts.get(pair_key, 0)
            pab = (cnt + alpha) / denom
            pmi = math.log2(pab / (pa * pb))
            neg_log_pab = -math.log2(pab)
            val = pmi / neg_log_pab if neg_log_pab > 1e-9 else 0.0
            val_clamped = round(max(-1.0, min(1.0, val)), 4)
            npmi[a][b] = val_clamped
            npmi[b][a] = val_clamped
            if cnt > 0:
                pair_stats[pair_key] = (cnt, round(pair_rating_sums[pair_key] / cnt, 3))

    return npmi, dict(single_counts), pair_stats


def _fit_all_candidate_matrices(
    train_baskets: list[tuple[list[str], float]],
    vocabulary: list[str],
) -> dict[str, dict[str, dict[str, float]]]:
    """Fit 5 competing unsupervised note-affinity models strictly on `train_baskets` (zero leakage)."""
    vocab_idx = {cid: idx for idx, cid in enumerate(vocabulary)}
    n_vocab = len(vocabulary)
    n_docs = len(train_baskets)

    # Build binary document-term matrix X (n_docs x n_vocab)
    X = np.zeros((n_docs, n_vocab), dtype=np.float64)
    for row_i, (notes, _) in enumerate(train_baskets):
        for n in notes:
            j = vocab_idx.get(n)
            if j is not None:
                X[row_i, j] = 1.0

    # Co-occurrence matrix C = X^T X
    C = X.T @ X
    counts = np.diag(C).copy()

    # 1. Baseline: Jaccard / Dice Co-occurrence Matrix
    jaccard_mat = np.zeros((n_vocab, n_vocab), dtype=np.float64)
    for i in range(n_vocab):
        for j in range(n_vocab):
            if i == j:
                jaccard_mat[i, j] = 1.0
            else:
                union = counts[i] + counts[j] - C[i, j]
                jaccard_mat[i, j] = (C[i, j] / union) if union > 0 else 0.0

    # 2. TF-IDF Weighted Note Vector Cosine Similarity
    idf = np.log((1.0 + n_docs) / (1.0 + counts)) + 1.0
    X_tfidf = X * idf
    # Columns represent notes across perfumes
    col_norms = np.linalg.norm(X_tfidf, axis=0) + 1e-9
    X_norm = X_tfidf / col_norms
    tfidf_cos_mat = X_norm.T @ X_norm

    # 3. Truncated SVD Latent Olfactory Embeddings (k=12) on TF-IDF transpose (notes x docs)
    k = min(12, max(2, n_vocab - 2), max(2, n_docs - 2))
    svd = TruncatedSVD(n_components=k, random_state=RANDOM_SEED)
    note_emb = svd.fit_transform(X_tfidf.T)
    emb_norms = np.linalg.norm(note_emb, axis=1, keepdims=True) + 1e-9
    note_emb_norm = note_emb / emb_norms
    svd_cos_mat = note_emb_norm @ note_emb_norm.T

    # 4. Smoothed Normalized Pointwise Mutual Information (NPMI, Bouma 2009)
    npmi_dict, _, _ = compute_npmi_matrix(train_baskets, vocabulary, alpha=SMOOTHING_ALPHA)
    npmi_mat = np.array(
        [[npmi_dict[a][b] for b in vocabulary] for a in vocabulary],
        dtype=np.float64,
    )

    # 5. Hybrid Ensemble: 0.65 * NPMI + 0.35 * SVD Cosine
    hybrid_mat = 0.65 * npmi_mat + 0.35 * svd_cos_mat

    def _to_dict(mat: np.ndarray) -> dict[str, dict[str, float]]:
        return {
            vocabulary[i]: {vocabulary[j]: round(float(mat[i, j]), 4) for j in range(n_vocab)}
            for i in range(n_vocab)
        }

    return {
        "Jaccard_Cooccurrence": _to_dict(jaccard_mat),
        "TFIDF_Cosine": _to_dict(tfidf_cos_mat),
        "TruncatedSVD_k12": _to_dict(svd_cos_mat),
        "Smoothed_NPMI": npmi_dict,
        "Hybrid_NPMI_SVD": _to_dict(hybrid_mat),
    }


def _score_cross_pair(matrix: dict[str, dict[str, float]], base_notes: list[str], top_notes: list[str]) -> float:
    vals = [
        matrix[a][b]
        for a in base_notes
        if a in matrix
        for b in top_notes
        if b in matrix[a] and a != b
    ]
    return float(sum(vals) / len(vals)) if vals else 0.0


def benchmark_layering_models(
    baskets: list[tuple[list[str], float]],
    vocabulary: list[str],
    volatility_by_id: dict[str, float],
    *,
    test_ratio: float = 0.20,
    negatives_per_positive: int = 5,
    max_test_queries: int = 1500,
) -> dict[str, Any]:
    """Zero-leakage Split-Perfume benchmark comparing 5 unsupervised affinity models.

    Protocol:
      - 80/20 deterministic split (`RANDOM_SEED = 42`): models train ONLY on the 80% train split.
      - Each held-out high-rated test perfume (>=4 canonical notes, rating >= 4.1) is split by
        physical volatility into its true fixative Base half (lowest volatility) and Top half
        (highest volatility).
      - Evaluates ROC-AUC, PR-AUC (Average Precision), Top-1 Accuracy, NDCG@5, and inference latency
        against mismatched hard-negative Top halves from unrelated test perfumes.
    """
    rng = np.random.default_rng(RANDOM_SEED)
    indices = np.arange(len(baskets))
    rng.shuffle(indices)

    split_idx = int(len(indices) * (1.0 - test_ratio))
    train_baskets = [baskets[i] for i in indices[:split_idx]]
    test_raw = [baskets[i] for i in indices[split_idx:]]

    # Build held-out volatility-split (Base, Top) ground-truth queries
    vocab_set = set(vocabulary)
    test_pairs: list[tuple[list[str], list[str]]] = []
    for notes, rating in test_raw:
        if rating < 4.1:
            continue
        uniq = sorted({n for n in notes if n in vocab_set}, key=lambda x: volatility_by_id.get(x, 0.5))
        if len(uniq) < 4:
            continue
        mid = len(uniq) // 2
        base_half = uniq[:mid]
        top_half = uniq[mid:]
        if base_half and top_half:
            test_pairs.append((base_half, top_half))

    if len(test_pairs) > max_test_queries:
        pick = rng.choice(len(test_pairs), size=max_test_queries, replace=False)
        test_pairs = [test_pairs[int(i)] for i in pick]

    t_fit = time.perf_counter()
    models = _fit_all_candidate_matrices(train_baskets, vocabulary)
    fit_seconds = round(time.perf_counter() - t_fit, 3)

    # Pre-sample fixed negative indices per query so all 5 models face the EXACT same test set
    n_test = len(test_pairs)
    neg_pool_per_query: list[list[int]] = []
    for qi in range(n_test):
        candidates = [j for j in range(n_test) if j != qi]
        chosen = rng.choice(candidates, size=min(negatives_per_positive, len(candidates)), replace=False)
        neg_pool_per_query.append([int(x) for x in chosen])

    results: list[dict[str, Any]] = []
    for model_name, mat in models.items():
        y_true: list[int] = []
        y_score: list[float] = []
        hits_at_1 = 0
        ndcg_at_5_sum = 0.0

        t_eval = time.perf_counter()
        for qi, (base_half, true_top) in enumerate(test_pairs):
            pos_score = _score_cross_pair(mat, base_half, true_top)
            y_true.append(1)
            y_score.append(pos_score)

            ranked_scores: list[tuple[float, int]] = [(pos_score, 1)]
            for neg_idx in neg_pool_per_query[qi]:
                neg_top = test_pairs[neg_idx][1]
                neg_score = _score_cross_pair(mat, base_half, neg_top)
                y_true.append(0)
                y_score.append(neg_score)
                ranked_scores.append((neg_score, 0))

            ranked_scores.sort(key=lambda x: x[0], reverse=True)
            if ranked_scores[0][1] == 1:
                hits_at_1 += 1
            for rank_pos, (_, rel) in enumerate(ranked_scores[:5], start=1):
                if rel == 1:
                    ndcg_at_5_sum += 1.0 / math.log2(rank_pos + 1.0)
                    break

        eval_ms = (time.perf_counter() - t_eval) * 1000.0
        n_scored_pairs = max(1, len(y_true))
        results.append(
            {
                "model": model_name,
                "roc_auc": round(float(roc_auc_score(y_true, y_score)), 4),
                "pr_auc": round(float(average_precision_score(y_true, y_score)), 4),
                "top1_accuracy": round(hits_at_1 / max(1, n_test), 4),
                "ndcg_at_5": round(ndcg_at_5_sum / max(1, n_test), 4),
                "avg_pair_latency_us": round((eval_ms * 1000.0) / n_scored_pairs, 2),
            }
        )

    results.sort(key=lambda r: (r["roc_auc"], r["ndcg_at_5"]), reverse=True)
    champion = results[0]
    return {
        "protocol": "Split-Perfume Zero-Leakage Volatility Recovery (80/20 split, seed=42)",
        "train_perfumes": len(train_baskets),
        "held_out_queries": n_test,
        "negatives_per_query": negatives_per_positive,
        "total_eval_pairs": n_test * (1 + negatives_per_positive),
        "fit_seconds_all_5_models": fit_seconds,
        "champion_model": champion["model"],
        "champion_metrics": champion,
        "leaderboard": results,
    }


def train_and_export_layering_affinity(
    duckdb_path: Path = DUCKDB_PATH,
    output_dir: Path = LAYERING_MODEL_DIR,
    min_rating_score: float = MIN_RATING_SCORE,
    min_rating_votes: int = MIN_RATING_VOTES,
) -> dict[str, Any]:
    """Learn NPMI co-occurrence matrices from Gold DuckDB and export JSON artifacts."""
    t0 = time.perf_counter()
    taxonomy = load_taxonomy(NOTES_TAXONOMY_PATH)
    canonical_vocab = sorted(taxonomy.by_id.keys())

    con = duckdb.connect(str(duckdb_path), read_only=True)
    try:
        rows = con.execute(
            """
            SELECT canonical_note_ids, accord_names, rating_score
            FROM gold.catalog_perfumes
            WHERE rating_score >= ?
              AND rating_votes >= ?
              AND canonical_note_ids IS NOT NULL
              AND array_length(canonical_note_ids) >= 2;
            """,
            [min_rating_score, min_rating_votes],
        ).fetchall()
    finally:
        con.close()

    note_baskets: list[tuple[list[str], float]] = []
    accord_baskets: list[tuple[list[str], float]] = []
    accord_counter: Counter[str] = Counter()

    for note_ids, accord_names, rating in rows:
        r = float(rating or 4.0)
        notes_list = [str(n) for n in (note_ids or []) if n]
        if len(notes_list) >= 2:
            note_baskets.append((notes_list, r))
        acc_list = [str(a).strip().lower() for a in (accord_names or []) if a]
        if acc_list:
            accord_baskets.append((acc_list, r))
            for a in set(acc_list):
                accord_counter[a] += 1

    accord_vocab = sorted(a for a, cnt in accord_counter.items() if cnt >= MIN_ACCORD_SUPPORT)

    volatility_by_id = {cid: entry.volatility_score for cid, entry in taxonomy.by_id.items()}
    benchmark = benchmark_layering_models(note_baskets, canonical_vocab, volatility_by_id)
    logger.info(
        "5-Model Zero-Leakage Benchmark complete | Champion=%s (ROC-AUC=%.4f, PR-AUC=%.4f, NDCG@5=%.4f)",
        benchmark["champion_model"],
        benchmark["champion_metrics"]["roc_auc"],
        benchmark["champion_metrics"]["pr_auc"],
        benchmark["champion_metrics"]["ndcg_at_5"],
    )

    note_npmi, note_support, note_pair_stats = compute_npmi_matrix(note_baskets, canonical_vocab)
    accord_npmi, accord_support, _ = compute_npmi_matrix(accord_baskets, accord_vocab)

    # Extract interpretable top synergies & clashes for reporting & jury documentation
    scored_note_pairs: list[dict[str, Any]] = []
    for i, a in enumerate(canonical_vocab):
        for b in canonical_vocab[i + 1 :]:
            cnt, mean_r = note_pair_stats.get((a, b), (0, 0.0))
            scored_note_pairs.append(
                {
                    "a": a,
                    "b": b,
                    "a_label_fr": taxonomy.by_id[a].label_fr,
                    "b_label_fr": taxonomy.by_id[b].label_fr,
                    "npmi": note_npmi[a][b],
                    "cooccurrence_count": cnt,
                    "mean_rating": mean_r,
                }
            )

    top_synergies = sorted(
        [p for p in scored_note_pairs if p["cooccurrence_count"] >= 100],
        key=lambda p: p["npmi"],
        reverse=True,
    )[:15]
    top_clashes = sorted(
        [p for p in scored_note_pairs if note_support.get(p["a"], 0) >= 300 and note_support.get(p["b"], 0) >= 300],
        key=lambda p: p["npmi"],
    )[:15]

    concept_meta = {
        cid: {
            "canonical_id": cid,
            "label_fr": entry.label_fr,
            "facet_fr": entry.facet_fr,
            "default_tier": entry.default_tier,
            "volatility_score": entry.volatility_score,
            "olfactory_family": entry.olfactory_family,
            "orb_color_hex": entry.orb_color_hex,
            "asset_path": entry.asset_path,
            "support_count": note_support.get(cid, 0),
        }
        for cid, entry in sorted(taxonomy.by_id.items())
    }

    artifact = {
        "model_version": "layering_npmi_v1",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "corpus_size": len(note_baskets),
        "filter_criteria": {
            "min_rating_score": min_rating_score,
            "min_rating_votes": min_rating_votes,
            "smoothing_alpha": SMOOTHING_ALPHA,
        },
        "canonical_concepts": canonical_vocab,
        "accord_vocab": accord_vocab,
        "concept_meta": concept_meta,
        "note_npmi": note_npmi,
        "accord_npmi": accord_npmi,
        "accord_support": accord_support,
    }

    elapsed = round(time.perf_counter() - t0, 3)
    metrics = {
        "model_version": "layering_npmi_v1",
        "trained_at": artifact["trained_at"],
        "training_seconds": elapsed,
        "corpus_size": len(note_baskets),
        "canonical_concepts_count": len(canonical_vocab),
        "accord_vocab_count": len(accord_vocab),
        "benchmark": benchmark,
        "top_synergies": top_synergies,
        "top_clashes": top_clashes,
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "affinity_matrix.json").write_text(
        json.dumps(artifact, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    (output_dir / "metrics.json").write_text(
        json.dumps(metrics, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    (output_dir / "benchmark_report.json").write_text(
        json.dumps(benchmark, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    logger.info(
        "Trained Layering NPMI v1 on %d high-confidence perfumes (%d notes, %d accords) in %.2fs.",
        len(note_baskets),
        len(canonical_vocab),
        len(accord_vocab),
        elapsed,
    )
    return metrics


if __name__ == "__main__":
    summary = train_and_export_layering_affinity()
    print(f"Corpus: {summary['corpus_size']} perfumes | Concepts: {summary['canonical_concepts_count']} | Accords: {summary['accord_vocab_count']}")
    bm = summary["benchmark"]
    print(f"\n=== 5-Model Zero-Leakage Benchmark ({bm['held_out_queries']} held-out queries, {bm['total_eval_pairs']} pairs) ===")
    for rank, row in enumerate(bm["leaderboard"], 1):
        star = " [CHAMPION]" if rank == 1 else ""
        print(
            f"  #{rank} {row['model']:22s} | ROC-AUC={row['roc_auc']:.4f} | PR-AUC={row['pr_auc']:.4f} "
            f"| Top-1={row['top1_accuracy']*100:5.1f}% | NDCG@5={row['ndcg_at_5']:.4f} | {row['avg_pair_latency_us']:4.1f} us/pair{star}"
        )
    print("\nTop 8 learned synergies (NPMI):")
    for item in summary["top_synergies"][:8]:
        print(f"  + {item['a_label_fr']} × {item['b_label_fr']}: NPMI={item['npmi']:+.3f} (n={item['cooccurrence_count']}, rating={item['mean_rating']})")
    print("\nTop 8 learned clashes / rare pairings (NPMI):")
    for item in summary["top_clashes"][:8]:
        print(f"  - {item['a_label_fr']} × {item['b_label_fr']}: NPMI={item['npmi']:+.3f} (n={item['cooccurrence_count']})")
