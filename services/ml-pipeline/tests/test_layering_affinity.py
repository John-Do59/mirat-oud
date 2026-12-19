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

from train_layering_affinity import compute_npmi_matrix  # noqa: E402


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
