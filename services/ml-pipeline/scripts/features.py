"""Shared olfactory feature engineering for Mir'at Oud similarity & CatBoost models.

Guarantees identical feature extraction between offline training (`ml-pipeline`)
and online inference (`ml-service`), preventing training-serving skew.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd

from build_silver import slugify
from config import OLFACTORY_FAMILIES, PYRAMID_WEIGHTS

CATEGORICAL_FEATURES = ("olfactory_family", "gender")
STRUCTURAL_NUMERIC_FEATURES = (
    "is_oriental_house",
    "note_count",
    "accord_count",
    "top_note_count",
    "middle_note_count",
    "base_note_count",
    "has_tiered_notes",
    "release_year_filled",
)


def parse_json_dict(raw: Any) -> dict[str, float]:
    """Safely parse a JSON dict string or pass through an existing dict."""
    if isinstance(raw, dict):
        return {str(k): float(v) for k, v in raw.items()}
    if not raw or (isinstance(raw, float) and np.isnan(raw)):
        return {}
    try:
        parsed = json.loads(str(raw))
        return {str(k): float(v) for k, v in parsed.items()} if isinstance(parsed, dict) else {}
    except (ValueError, TypeError):
        return {}


def compute_pyramid_note_weights(
    top_notes: dict[str, float],
    middle_notes: dict[str, float],
    base_notes: dict[str, float],
    flat_notes: dict[str, float],
    notes_voted: bool | None = None,
    pyramid_weights: dict[str, float] = PYRAMID_WEIGHTS,
) -> tuple[dict[str, float], dict[str, str]]:
    """Combine pyramid tier weights (Base 0.50 / Heart 0.35 / Top 0.15) with community weights.

    Handles the Fragrantica SCHEMA.md caveat where all-zero note weights mean
    'unvoted' rather than 'absent'. Canonicalizes spelling variants via `slugify`.

    Returns:
      - slug_weights: {note_slug: combined_weight}
      - slug_display: {note_slug: display_name}
    """
    tiers = (
        ("base", base_notes),
        ("middle", middle_notes),
        ("top", top_notes),
        ("flat", flat_notes),
    )

    if notes_voted is None:
        notes_voted = any(
            w > 0.0 for _, tier_dict in tiers for w in tier_dict.values()
        )

    slug_weights: dict[str, float] = {}
    slug_display: dict[str, str] = {}

    for tier_name, tier_dict in tiers:
        tier_mult = pyramid_weights[tier_name]
        for raw_name, raw_weight in tier_dict.items():
            note_slug = slugify(raw_name)
            if not note_slug:
                continue
            if notes_voted:
                # Preserve present notes with low votes (floor 0.25) while rewarding prominent notes
                comm_factor = 0.25 + 0.75 * (max(0.0, min(100.0, float(raw_weight))) / 100.0)
            else:
                # Uniform community factor when no user has voted this perfume's notes yet
                comm_factor = 0.65

            combined = tier_mult * comm_factor
            # If the same note appears in multiple tiers, accumulate capped contribution
            if note_slug in slug_weights:
                slug_weights[note_slug] = max(slug_weights[note_slug], combined) + 0.20 * min(
                    slug_weights[note_slug], combined
                )
            else:
                slug_weights[note_slug] = combined
                slug_display[note_slug] = raw_name

    return slug_weights, slug_display


def compute_accord_weights(accords: dict[str, float]) -> dict[str, float]:
    """Normalize accord strengths from [0, 100] into [0, 1]."""
    out: dict[str, float] = {}
    for raw_name, raw_strength in accords.items():
        key = str(raw_name).strip().lower()
        if not key:
            continue
        val = float(raw_strength)
        norm = (max(0.0, min(100.0, val)) / 100.0) if val > 0.0 else 0.50
        if key not in out or norm > out[key]:
            out[key] = norm
    return out


@dataclass
class PerformanceFeatureSchema:
    """Ordered schema persisted alongside CatBoost models for SHAP & serving."""

    accord_vocab: list[str]
    note_vocab: list[str]
    note_display_names: dict[str, str]
    feature_names: list[str]
    categorical_features: list[str]
    human_labels: dict[str, str]
    median_release_year: float

    def to_dict(self) -> dict[str, Any]:
        return {
            "accord_vocab": self.accord_vocab,
            "note_vocab": self.note_vocab,
            "note_display_names": self.note_display_names,
            "feature_names": self.feature_names,
            "categorical_features": self.categorical_features,
            "human_labels": self.human_labels,
            "median_release_year": self.median_release_year,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> PerformanceFeatureSchema:
        return cls(**data)


def fit_performance_feature_schema(
    df: pd.DataFrame,
    top_n_accords: int = 65,
    top_n_notes: int = 250,
) -> PerformanceFeatureSchema:
    """Fit top accord and canonical note vocabularies on the training split only."""
    from collections import Counter

    accord_counts: Counter[str] = Counter()
    note_counts: Counter[str] = Counter()
    note_display_counts: dict[str, Counter[str]] = {}

    for row in df.itertuples(index=False):
        accords = compute_accord_weights(parse_json_dict(row.accords_json))
        accord_counts.update(accords.keys())

        note_w, note_disp = compute_pyramid_note_weights(
            parse_json_dict(row.top_notes_json),
            parse_json_dict(row.middle_notes_json),
            parse_json_dict(row.base_notes_json),
            parse_json_dict(row.flat_notes_json),
            notes_voted=bool(row.notes_voted),
        )
        note_counts.update(note_w.keys())
        for slug, disp in note_disp.items():
            note_display_counts.setdefault(slug, Counter())[disp] += 1

    accord_vocab = [name for name, _ in accord_counts.most_common(top_n_accords)]
    note_vocab = [slug for slug, _ in note_counts.most_common(top_n_notes)]
    note_display_names = {
        slug: note_display_counts[slug].most_common(1)[0][0]
        for slug in note_vocab
    }

    accord_cols = [f"accord:{name}" for name in accord_vocab]
    note_cols = [f"note:{slug}" for slug in note_vocab]
    feature_names = (
        list(CATEGORICAL_FEATURES)
        + list(STRUCTURAL_NUMERIC_FEATURES)
        + accord_cols
        + note_cols
    )

    human_labels: dict[str, str] = {
        "olfactory_family": "Famille olfactive",
        "gender": "Genre",
        "is_oriental_house": "Maison orientale",
        "note_count": "Nombre total de notes",
        "accord_count": "Nombre d'accords",
        "top_note_count": "Nombre de notes de tête",
        "middle_note_count": "Nombre de notes de cœur",
        "base_note_count": "Nombre de notes de fond",
        "has_tiered_notes": "Pyramide structurée",
        "release_year_filled": "Année de sortie",
    }
    for acc in accord_vocab:
        human_labels[f"accord:{acc}"] = f"Accord : {acc.title()}"
    for slug in note_vocab:
        human_labels[f"note:{slug}"] = f"Note : {note_display_names[slug]}"

    years = pd.to_numeric(df["year"], errors="coerce").dropna()
    median_year = float(years.median()) if len(years) else 2018.0

    return PerformanceFeatureSchema(
        accord_vocab=accord_vocab,
        note_vocab=note_vocab,
        note_display_names=note_display_names,
        feature_names=feature_names,
        categorical_features=list(CATEGORICAL_FEATURES),
        human_labels=human_labels,
        median_release_year=median_year,
    )


def build_performance_feature_frame(
    df: pd.DataFrame,
    schema: PerformanceFeatureSchema,
) -> pd.DataFrame:
    """Transform a Gold-formatted DataFrame into the exact CatBoost feature matrix."""
    n_rows = len(df)
    n_accords = len(schema.accord_vocab)
    n_notes = len(schema.note_vocab)

    accord_to_idx = {name: i for i, name in enumerate(schema.accord_vocab)}
    note_to_idx = {slug: i for i, slug in enumerate(schema.note_vocab)}

    accord_mat = np.zeros((n_rows, n_accords), dtype=np.float32)
    note_mat = np.zeros((n_rows, n_notes), dtype=np.float32)
    top_counts = np.zeros(n_rows, dtype=np.int32)
    mid_counts = np.zeros(n_rows, dtype=np.int32)
    base_counts = np.zeros(n_rows, dtype=np.int32)

    for i, row in enumerate(df.itertuples(index=False)):
        accords = compute_accord_weights(parse_json_dict(row.accords_json))
        for acc_name, val in accords.items():
            j = accord_to_idx.get(acc_name)
            if j is not None:
                accord_mat[i, j] = val

        t_d = parse_json_dict(row.top_notes_json)
        m_d = parse_json_dict(row.middle_notes_json)
        b_d = parse_json_dict(row.base_notes_json)
        f_d = parse_json_dict(row.flat_notes_json)
        top_counts[i] = len(t_d)
        mid_counts[i] = len(m_d)
        base_counts[i] = len(b_d)

        note_w, _ = compute_pyramid_note_weights(
            t_d, m_d, b_d, f_d, notes_voted=bool(row.notes_voted)
        )
        for slug, val in note_w.items():
            j = note_to_idx.get(slug)
            if j is not None:
                note_mat[i, j] = val

    # Categorical columns
    olf_fam = (
        df["olfactory_family"]
        .fillna("woody_spicy")
        .astype(str)
        .where(lambda s: s.isin(OLFACTORY_FAMILIES), "woody_spicy")
        .to_numpy()
    )
    gender = (
        df["gender"]
        .fillna("unisex")
        .astype(str)
        .str.lower()
        .where(lambda s: s.isin(["male", "female", "unisex"]), "unisex")
        .to_numpy()
    )
    years = (
        pd.to_numeric(df["year"], errors="coerce")
        .fillna(schema.median_release_year)
        .to_numpy(dtype=np.float32)
    )

    base_dict: dict[str, Any] = {
        "olfactory_family": olf_fam,
        "gender": gender,
        "is_oriental_house": df["is_oriental_house"].astype(np.int8).to_numpy(),
        "note_count": df["note_count"].fillna(0).to_numpy(dtype=np.int32),
        "accord_count": df["accord_count"].fillna(0).to_numpy(dtype=np.int32),
        "top_note_count": top_counts,
        "middle_note_count": mid_counts,
        "base_note_count": base_counts,
        "has_tiered_notes": df["has_tiered_notes"].astype(np.int8).to_numpy(),
        "release_year_filled": years,
    }

    base_df = pd.DataFrame(base_dict)
    accord_df = pd.DataFrame(accord_mat, columns=[f"accord:{a}" for a in schema.accord_vocab])
    note_df = pd.DataFrame(note_mat, columns=[f"note:{n}" for n in schema.note_vocab])

    result = pd.concat([base_df, accord_df, note_df], axis=1)
    return result[schema.feature_names]
