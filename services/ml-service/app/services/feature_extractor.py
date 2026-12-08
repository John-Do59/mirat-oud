"""Self-contained CatBoost v2 feature builder matching `ml-pipeline/scripts/features.py`."""

from __future__ import annotations

import json
import re
import unicodedata
from typing import Any

import numpy as np
import pandas as pd

_WHITESPACE_RE = re.compile(r"\s+")
_SLUG_RE = re.compile(r"[^a-z0-9]+")
_OLFACTORY_FAMILIES = frozenset(
    {"amber_oriental", "woody_spicy", "floral_powdery", "fresh_citrus", "gourmand"}
)
_CONCENTRATION_TYPES = frozenset(
    {"extrait", "oil_attar", "elixir", "edp_intense", "parfum", "edp", "edt", "edc", "mist", "unknown"}
)
PYRAMID_WEIGHTS: dict[str, float] = {
    "base": 0.50,
    "middle": 0.35,
    "top": 0.15,
    "flat": 0.33,
}


def normalize_text(value: Any) -> str:
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return ""
    decomposed = unicodedata.normalize("NFKD", str(value).strip())
    ascii_like = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return _WHITESPACE_RE.sub(" ", ascii_like).strip().lower()


def slugify(value: str) -> str:
    return _SLUG_RE.sub("-", normalize_text(value)).strip("-")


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
    concentration_type: str,
    brand: str | None,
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
    """Build a 1-row DataFrame matching the exact ordered schema expected by CatBoost v2."""
    accord_vocab: list[str] = schema["accord_vocab"]
    note_vocab: list[str] = schema["note_vocab"]
    known_brands: set[str] = set(schema.get("known_brands") or [])
    feature_names: list[str] = schema["feature_names"]
    median_year: float = float(schema["median_release_year"])

    acc_weights = compute_accord_weights(accords)
    note_weights = compute_pyramid_note_weights(
        top_notes, middle_notes, base_notes, flat_notes, notes_voted=notes_voted
    )

    fam = olfactory_family if olfactory_family in _OLFACTORY_FAMILIES else "woody_spicy"
    gen = gender.lower() if gender and gender.lower() in {"male", "female", "unisex"} else "unisex"
    conc = (
        concentration_type.lower()
        if concentration_type and concentration_type.lower() in _CONCENTRATION_TYPES
        else "unknown"
    )

    tc, mc, bc = len(top_notes), len(middle_notes), len(base_notes)
    tiered_sum = tc + mc + bc
    base_share = (bc / tiered_sum) if tiered_sum > 0 else 0.0
    top_share = (tc / tiered_sum) if tiered_sum > 0 else 0.0
    max_acc_strength = max(acc_weights.values()) if acc_weights else 0.0

    brand_norm = normalize_text(brand) if brand else ""
    if not brand_norm:
        brand_grouped = "unknown"
    elif brand_norm in known_brands:
        brand_grouped = brand_norm
    else:
        brand_grouped = "other_house"

    row: dict[str, Any] = {
        "olfactory_family": fam,
        "gender": gen,
        "concentration_type": conc,
        "brand_grouped": brand_grouped,
        "is_oriental_house": np.int8(1 if is_oriental_house else 0),
        "note_count": np.int32(len(note_weights)),
        "accord_count": np.int32(len(acc_weights)),
        "top_note_count": np.int32(tc),
        "middle_note_count": np.int32(mc),
        "base_note_count": np.int32(bc),
        "base_note_share": np.float32(base_share),
        "top_note_share": np.float32(top_share),
        "max_accord_strength": np.float32(max_acc_strength),
        "has_tiered_notes": np.int8(1 if (tc or mc or bc) else 0),
        "release_year_filled": np.float32(year if year is not None else median_year),
    }

    for acc in accord_vocab:
        row[f"accord:{acc}"] = np.float32(acc_weights.get(acc, 0.0))
    for slug in note_vocab:
        row[f"note:{slug}"] = np.float32(note_weights.get(slug, 0.0))

    return pd.DataFrame([row])[feature_names]
