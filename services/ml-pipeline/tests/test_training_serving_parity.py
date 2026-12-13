"""Training-Serving Parity tests between `ml-pipeline` and `ml-service`.

Guards against silent training-serving skew across both ML subsystems:
1. Stage-2 Dupe Re-ranker feature contract (`reranker_features.py` in both services)
2. CatBoost Performance v3 feature vectorization (`features.py` vs `feature_extractor.py`)

100% artifact-free: runs on every GitHub Actions PR without requiring local DuckDB or .cbm files.
"""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

PIPELINE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = PIPELINE_ROOT.parent.parent
SCRIPTS_DIR = PIPELINE_ROOT / "scripts"
ML_SERVICE_SERVICES_DIR = REPO_ROOT / "services" / "ml-service" / "app" / "services"
TAXONOMY_PATH = PIPELINE_ROOT / "data" / "reference" / "notes_taxonomy.json"

if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from features import PerformanceFeatureSchema, build_performance_feature_frame  # noqa: E402
from reranker_features import (  # noqa: E402
    FULL_HYBRID_FEATURES as TRAIN_FULL_HYBRID,
    OLFACTORY_TEMPORAL_FEATURES as TRAIN_OLFACTORY_TEMPORAL,
)


def _load_module_from_path(module_name: str, file_path: Path) -> Any:
    spec = importlib.util.spec_from_file_location(module_name, file_path)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_reranker_v4_feature_contract_parity() -> None:
    """Training and serving Stage-2 re-ranker feature tuples must match exactly in name and order."""
    serving_mod = _load_module_from_path(
        "ml_service_reranker_features",
        ML_SERVICE_SERVICES_DIR / "reranker_features.py",
    )
    assert tuple(serving_mod.OLFACTORY_TEMPORAL_FEATURES) == tuple(TRAIN_OLFACTORY_TEMPORAL)
    assert tuple(serving_mod.FULL_HYBRID_FEATURES) == tuple(TRAIN_FULL_HYBRID)
    assert len(TRAIN_FULL_HYBRID) == 24


def test_catboost_performance_v3_training_serving_vector_parity() -> None:
    """Training (`features.py`) and serving (`feature_extractor.py`) must produce identical feature rows."""
    serving_fe = _load_module_from_path(
        "ml_service_feature_extractor",
        ML_SERVICE_SERVICES_DIR / "feature_extractor.py",
    )

    taxonomy_payload = json.loads(TAXONOMY_PATH.read_text(encoding="utf-8"))
    accord_vocab = ["oud", "amber", "warm spicy", "vanilla", "citrus", "sweet"]
    canon_vocab = ["oud", "amber", "vanilla", "bergamot", "saffron", "rose"]
    note_vocab = ["agarwood-oud", "amber", "madagascar-vanilla", "bergamot", "saffron", "damask-rose"]
    known_brands = ["lattafa perfumes", "armaf", "rasasi"]

    base_meta_cols = [
        "olfactory_family",
        "gender",
        "concentration_type",
        "brand_grouped",
        "is_oriental_house",
        "note_count",
        "accord_count",
        "top_note_count",
        "middle_note_count",
        "base_note_count",
        "base_note_share",
        "top_note_share",
        "max_accord_strength",
        "mean_note_volatility",
        "has_tiered_notes",
        "release_year_filled",
    ]
    feature_names = (
        base_meta_cols
        + [f"accord:{a}" for a in accord_vocab]
        + [f"canon:{c}" for c in canon_vocab]
        + [f"note:{n}" for n in note_vocab]
    )
    cat_features = ["olfactory_family", "gender", "concentration_type", "brand_grouped"]

    schema = PerformanceFeatureSchema(
        accord_vocab=accord_vocab,
        canon_vocab=canon_vocab,
        note_vocab=note_vocab,
        known_brands=known_brands,
        feature_names=feature_names,
        categorical_features=cat_features,
        median_release_year=2020.0,
        note_display_names={},
        human_labels={},
        taxonomy_payload=taxonomy_payload,
    )

    accords = {"Oud": 100.0, "Amber": 85.0, "Warm Spicy": 70.0}
    top_notes = {"Bergamot": 80.0, "Saffron": 90.0}
    middle_notes = {"Damask Rose": 75.0}
    base_notes = {"Agarwood (Oud)": 100.0, "Madagascar Vanilla": 85.0, "Amber": 80.0}

    # Build canonical note dicts the same way Gold stores them
    from taxonomy import load_taxonomy  # noqa: E402

    tax = load_taxonomy(TAXONOMY_PATH)
    train_df = pd.DataFrame(
        [
            {
                "olfactory_family": "amber_oriental",
                "gender": "unisex",
                "concentration_type": "extrait",
                "brand_normalized": "lattafa perfumes",
                "is_oriental_house": True,
                "year": 2023.0,
                "accords_json": json.dumps(accords),
                "top_notes_json": json.dumps(top_notes),
                "middle_notes_json": json.dumps(middle_notes),
                "base_notes_json": json.dumps(base_notes),
                "flat_notes_json": json.dumps({}),
                "canonical_top_notes_json": json.dumps(tax.canonicalize_dict(top_notes)),
                "canonical_middle_notes_json": json.dumps(tax.canonicalize_dict(middle_notes)),
                "canonical_base_notes_json": json.dumps(tax.canonicalize_dict(base_notes)),
                "canonical_flat_notes_json": json.dumps({}),
                "note_count": len(top_notes) + len(middle_notes) + len(base_notes),
                "accord_count": len(accords),
                "has_tiered_notes": True,
                "notes_voted": True,
            }
        ]
    )

    X_train = build_performance_feature_frame(train_df, schema)
    X_serve = serving_fe.build_single_feature_frame(
        olfactory_family="amber_oriental",
        gender="unisex",
        concentration_type="extrait",
        brand="Lattafa Perfumes",
        is_oriental_house=True,
        year=2023,
        accords=accords,
        top_notes=top_notes,
        middle_notes=middle_notes,
        base_notes=base_notes,
        flat_notes={},
        notes_voted=True,
        schema=schema.to_dict(),
    )

    assert list(X_train.columns) == list(X_serve.columns) == feature_names
    for col in feature_names:
        if col in cat_features:
            assert X_train.iloc[0][col] == X_serve.iloc[0][col], f"Categorical skew on {col}"
        else:
            v_tr = float(X_train.iloc[0][col])
            v_sv = float(X_serve.iloc[0][col])
            assert np.isclose(v_tr, v_sv, atol=1e-5), f"Numeric skew on {col}: train={v_tr} vs serve={v_sv}"
