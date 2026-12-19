"""Tests for Model 3: Unsupervised NPMI Oriental Layering Affinity (`train_layering_affinity.py`)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

SCRIPTS_DIR = Path(__file__).resolve().parent.parent / "scripts"
MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from train_layering_affinity import benchmark_layering_models, compute_npmi_matrix  # noqa: E402


def test_compute_npmi_matrix_positive_synergy_and_negative_clash() -> None:
    """Co-occurring pairs yield positive NPMI, disjoint pairs yield negative NPMI, symmetric & bounded."""
    vocab = ["oud", "saffron", "rose", "marine", "citrus"]
    baskets = (
        [(["oud", "saffron", "rose"], 4.4)] * 60
        + [(["marine", "citrus"], 4.1)] * 60
        + [(["oud", "rose"], 4.2)] * 20
        + [(["citrus", "rose"], 4.0)] * 10
    )

    npmi, counts, pair_stats = compute_npmi_matrix(baskets, vocab, alpha=1.0)

    assert counts["oud"] == 80
    assert counts["marine"] == 60
    assert pair_stats[("oud", "saffron")][0] == 60

    # Symmetric & strictly bounded in [-1, 1]
    for a in vocab:
        assert npmi[a][a] == 1.0
        for b in vocab:
            assert -1.0 <= npmi[a][b] <= 1.0
            assert npmi[a][b] == npmi[b][a]

    # Proven synergies > 0, never-paired clash < 0
    assert npmi["oud"]["saffron"] > 0.3
    assert npmi["marine"]["citrus"] > 0.3
    assert npmi["oud"]["marine"] < -0.3


def test_trained_layering_artifact_integrity_when_present() -> None:
    """Validate the real Gold-trained NPMI artifact if present locally."""
    artifact_path = MODELS_DIR / "layering_v1" / "affinity_matrix.json"
    if not artifact_path.exists():
        pytest.skip("Trained layering_v1 artifact not present locally.")

    payload = json.loads(artifact_path.read_text(encoding="utf-8"))
    assert payload["model_version"] == "layering_npmi_v1"
    assert payload["corpus_size"] >= 30_000
    assert len(payload["canonical_concepts"]) == 45

    note_npmi = payload["note_npmi"]
    # Classic Oriental perfumery pair Oud x Saffron must show strong positive NPMI
    assert note_npmi["oud"]["saffron"] > 0.25
    assert note_npmi["incense"]["myrrh"] > 0.15


def test_benchmark_layering_models_compares_all_5_candidates_ci_safe() -> None:
    """Verify the Zero-Leakage 5-model benchmark runs cleanly and ranks all 5 families."""
    vocab = ["oud", "amber", "vanilla", "saffron", "rose", "citrus", "marine", "mint"]
    vol = {
        "oud": 0.12,
        "amber": 0.18,
        "vanilla": 0.22,
        "rose": 0.52,
        "saffron": 0.60,
        "citrus": 0.85,
        "marine": 0.88,
        "mint": 0.90,
    }
    baskets = (
        [(["oud", "amber", "saffron", "rose"], 4.4)] * 50
        + [(["vanilla", "amber", "rose", "saffron"], 4.3)] * 50
        + [(["citrus", "marine", "mint", "rose"], 4.2)] * 50
        + [(["oud", "vanilla", "saffron", "amber"], 4.5)] * 50
    )
    bm = benchmark_layering_models(
        baskets,
        vocab,
        vol,
        test_ratio=0.25,
        negatives_per_positive=3,
        max_test_queries=40,
    )
    assert len(bm["leaderboard"]) == 5
    model_names = {r["model"] for r in bm["leaderboard"]}
    assert model_names == {
        "Jaccard_Cooccurrence",
        "TFIDF_Cosine",
        "TruncatedSVD_k12",
        "Smoothed_NPMI",
        "Hybrid_NPMI_SVD",
    }
    assert bm["champion_metrics"]["roc_auc"] > 0.55
