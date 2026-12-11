"""Unit and artifact quality tests for the Stage-2 Learning-to-Rank Re-ranker (v4)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

SCRIPTS_DIR = Path(__file__).resolve().parent.parent / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from config import MODELS_DIR  # noqa: E402
from reranker_features import (  # noqa: E402
    clean_description_for_tfidf,
    extract_subfamily,
)

RERANK_DIR = MODELS_DIR / "reranker"


class TestRerankerFeatureHygiene:
    def test_extract_subfamily_parses_fragrantica_descriptions(self) -> None:
        desc = "Tobacco Vanille by Tom Ford is a Oriental Spicy fragrance for women and men."
        assert extract_subfamily(desc) == "oriental spicy"
        assert extract_subfamily("Aventus by Creed is a Chypre Fruity fragrance for men.") == "chypre fruity"
        assert extract_subfamily("") == ""

    def test_clean_description_strips_brand_name_year_and_perfumer(self) -> None:
        desc = (
            "Sauvage Elixir by Dior is a Aromatic fragrance for men. "
            "Sauvage Elixir was launched in 2021. The nose behind this fragrance is Francois Demachy. "
            "Top notes are Cinnamon and Nutmeg."
        )
        cleaned = clean_description_for_tfidf(desc, brand="Dior", name="Sauvage Elixir")
        assert "dior" not in cleaned
        assert "sauvage" not in cleaned
        assert "elixir" not in cleaned
        assert "2021" not in cleaned
        assert "demachy" not in cleaned
        assert "aromatic" in cleaned
        assert "cinnamon" in cleaned


@pytest.mark.skipif(
    not (RERANK_DIR / "reranker_eval_report.json").exists(),
    reason="Stage-2 reranker artifacts have not been trained yet.",
)
class TestTwoStageRerankerArtifacts:
    def test_zero_leakage_audit_has_zero_overlap(self) -> None:
        report = json.loads((RERANK_DIR / "reranker_eval_report.json").read_text(encoding="utf-8"))
        audit = report["zero_leakage_audit"]
        assert audit["overlap_train_vs_external"] == 0
        assert audit["overlap_val_vs_external"] == 0
        assert audit["overlap_train_vs_internal_test"] == 0
        assert audit["uses_community_votes_as_features"] is False
        assert audit["external_curated_zero_touch_references"] >= 100

    def test_champion_substantially_beats_stage1_on_both_benchmarks(self) -> None:
        report = json.loads((RERANK_DIR / "reranker_eval_report.json").read_text(encoding="utf-8"))
        s1_int = report["stage1_baseline"]["internal_test_metrics"]
        s1_ext = report["stage1_baseline"]["external_curated_zero_touch_metrics"]
        ch_int = report["champion"]["internal_test_metrics"]
        ch_ext = report["champion"]["external_curated_zero_touch_metrics"]

        # Must substantially beat Stage-1 v3 on BOTH Internal Hold-Out AND Zero-Touch External Curated
        assert ch_int["ndcg_at_10"] > s1_int["ndcg_at_10"] + 0.05
        assert ch_ext["ndcg_at_10"] > s1_ext["ndcg_at_10"] + 0.10
        assert ch_ext["precision_at_1"] > s1_ext["precision_at_1"] + 0.10
        assert ch_ext["hit_rate_at_10"] > s1_ext["hit_rate_at_10"] + 0.05
        assert report["champion"]["stage2_latency_ms"] < 25.0
