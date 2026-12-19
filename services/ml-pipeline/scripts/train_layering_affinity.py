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

from config import DUCKDB_PATH, MODELS_DIR, NOTES_TAXONOMY_PATH
from taxonomy import load_taxonomy

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mirat_oud.train_layering_affinity")

LAYERING_MODEL_DIR = MODELS_DIR / "layering_v1"
AFFINITY_ARTIFACT_PATH = LAYERING_MODEL_DIR / "affinity_matrix.json"
METRICS_ARTIFACT_PATH = LAYERING_MODEL_DIR / "metrics.json"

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
    print("\nTop 8 learned synergies (NPMI):")
    for item in summary["top_synergies"][:8]:
        print(f"  + {item['a_label_fr']} × {item['b_label_fr']}: NPMI={item['npmi']:+.3f} (n={item['cooccurrence_count']}, rating={item['mean_rating']})")
    print("\nTop 8 learned clashes / rare pairings (NPMI):")
    for item in summary["top_clashes"][:8]:
        print(f"  - {item['a_label_fr']} × {item['b_label_fr']}: NPMI={item['npmi']:+.3f} (n={item['cooccurrence_count']})")
