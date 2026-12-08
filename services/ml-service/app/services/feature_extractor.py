"""Self-contained CatBoost feature builder matching `ml-pipeline/scripts/features.py`."""

from __future__ import annotations

import json
import re
import unicodedata
from typing import Any

import numpy as np
import pandas as pd

_SLUG_RE = re.compile(r"[^a-z0-9]+")
_OLFACTORY_FAMILIES = frozenset(
    {"amber_oriental", "woody_spicy", "floral_powdery", "fresh_citrus", "gourmand"}
)
PYRAMID_WEIGHTS: dict[str, float] = {
    "base": 0.50,
    "middle": 0.35,
    "top": 0.15,
    "flat": 0.33,
}


def slugify(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value.strip())
    ascii_like = "".join(ch for ch in decomposed if not unicodedata.combining(ch)).lower()
    return _SLUG_RE.sub("-", ascii_like).strip("-")


def parse_json_dict(raw: Any) -> dict[str, float]:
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
) -> dict[str, float]:
    """Combine pyramid tier weights with community prominence weights identically to training."""
    tiers = (
        ("base", base_notes),
        ("middle", middle_notes),
        ("top", top_notes),
        ("flat", flat_notes),
    )
    if notes_voted is None:
        notes_voted = any(w > 0.0 for _, d in tiers for w in d.values())

    slug_weights: dict[str, float] = {}
    for tier_name, tier_dict in tiers:
        tier_mult = PYRAMID_WEIGHTS[tier_name]
        for raw_name, raw_weight in tier_dict.items():
            note_slug = slugify(raw_name)
            if not note_slug:
                continue
            if notes_voted:
                comm_factor = 0.25 + 0.75 * (max(0.0, min(100.0, float(raw_weight))) / 100.0)
            else:
                comm_factor = 0.65
            combined = tier_mult * comm_factor
            if note_slug in slug_weights:
                slug_weights[note_slug] = max(slug_weights[note_slug], combined) + 0.20 * min(
                    slug_weights[note_slug], combined
                )
            else:
                slug_weights[note_slug] = combined
    return slug_weights


def compute_accord_weights(accords: dict[str, float]) -> dict[str, float]:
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


def build_single_feature_frame(
    *,
    olfactory_family: str,
    gender: str,
    is_oriental_house: bool,
    year: int | None,
    accords: dict[str, float],
    top_notes: dict[str, float],
    middle_notes: dict[str, float],
    base_notes: dict[str, float],
    flat_notes: dict[str, float],
    notes_voted: bool | None,
    schema: dict[str, Any],
) -> pd.DataFrame:
    """Build a 1-row DataFrame matching the exact ordered schema expected by CatBoost."""
    accord_vocab: list[str] = schema["accord_vocab"]
    note_vocab: list[str] = schema["note_vocab"]
    feature_names: list[str] = schema["feature_names"]
    median_year: float = float(schema["median_release_year"])

    acc_weights = compute_accord_weights(accords)
    note_weights = compute_pyramid_note_weights(
        top_notes, middle_notes, base_notes, flat_notes, notes_voted=notes_voted
    )

    fam = olfactory_family if olfactory_family in _OLFACTORY_FAMILIES else "woody_spicy"
    gen = gender.lower() if gender and gender.lower() in {"male", "female", "unisex"} else "unisex"

    row: dict[str, Any] = {
        "olfactory_family": fam,
        "gender": gen,
        "is_oriental_house": np.int8(1 if is_oriental_house else 0),
        "note_count": np.int32(len(note_weights)),
        "accord_count": np.int32(len(acc_weights)),
        "top_note_count": np.int32(len(top_notes)),
        "middle_note_count": np.int32(len(middle_notes)),
        "base_note_count": np.int32(len(base_notes)),
        "has_tiered_notes": np.int8(1 if (top_notes or middle_notes or base_notes) else 0),
        "release_year_filled": np.float32(year if year is not None else median_year),
    }

    for acc in accord_vocab:
        row[f"accord:{acc}"] = np.float32(acc_weights.get(acc, 0.0))
    for slug in note_vocab:
        row[f"note:{slug}"] = np.float32(note_weights.get(slug, 0.0))

    return pd.DataFrame([row])[feature_names]
