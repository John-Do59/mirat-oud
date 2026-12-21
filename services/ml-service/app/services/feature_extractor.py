"""Self-contained CatBoost v3 feature builder matching `ml-pipeline/scripts/features.py`."""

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
DEFAULT_MOLECULAR_WEIGHT = 185.0
DEFAULT_XLOGP = 3.0
DEFAULT_TPSA = 24.0


def compute_weighted_physicochemical_props(
    canon_weights: dict[str, float],
    molecules_map: dict[str, list[float]] | None,
) -> tuple[float, float, float]:
    """Mirror `ml-pipeline/scripts/features.py` PubChem physicochemical aggregation exactly."""
    if not canon_weights or not molecules_map:
        return DEFAULT_MOLECULAR_WEIGHT, DEFAULT_XLOGP, DEFAULT_TPSA
    mw_num = xlp_num = tpsa_num = den = 0.0
    for cid, w in canon_weights.items():
        props = molecules_map.get(cid)
        if props is None or w <= 0.0:
            continue
        mw_num += w * float(props[0])
        xlp_num += w * float(props[1])
        tpsa_num += w * float(props[2])
        den += w
    if den <= 0.0:
        return DEFAULT_MOLECULAR_WEIGHT, DEFAULT_XLOGP, DEFAULT_TPSA
    return float(mw_num / den), float(xlp_num / den), float(tpsa_num / den)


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


class _EmbeddedTaxonomyResolver:
    """Zero-dependency canonical note resolver hydrated from `feature_schema.joblib`."""

    def __init__(self, payload: dict[str, Any] | None) -> None:
        self._alias_map: dict[str, tuple[str, float]] = {}
        self._rules: list[tuple[str, float, tuple[str, ...], tuple[str, ...]]] = []
        if not payload:
            return
        for item in payload.get("notes") or []:
            cid = str(item["canonical_id"])
            vol = float(item.get("volatility_score", 0.50))
            self._alias_map[normalize_text(cid.replace("_", " "))] = (cid, vol)
            for alias in item.get("aliases") or []:
                norm_a = normalize_text(alias)
                if norm_a and norm_a not in self._alias_map:
                    self._alias_map[norm_a] = (cid, vol)
            subs = tuple(normalize_text(p) for p in (item.get("substring_patterns") or []) if normalize_text(p))
            excs = tuple(normalize_text(p) for p in (item.get("exclude_patterns") or []) if normalize_text(p))
            if subs:
                self._rules.append((cid, vol, subs, excs))

    def resolve(self, raw_note: str) -> tuple[str | None, float]:
        norm = normalize_text(raw_note)
        if not norm:
            return None, 0.50
        exact = self._alias_map.get(norm)
        if exact is not None:
            return exact[0], exact[1]
        for cid, vol, subs, excs in self._rules:
            if any(exc in norm for exc in excs):
                continue
            if any(pat in norm for pat in subs):
                return cid, vol
        return None, 0.50


_RESOLVER_CACHE: dict[int, _EmbeddedTaxonomyResolver] = {}


def _get_resolver(taxonomy_payload: dict[str, Any] | None) -> _EmbeddedTaxonomyResolver:
    key = id(taxonomy_payload)
    resolver = _RESOLVER_CACHE.get(key)
    if resolver is None:
        resolver = _EmbeddedTaxonomyResolver(taxonomy_payload)
        _RESOLVER_CACHE[key] = resolver
    return resolver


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


def compute_canonical_note_weights_and_volatility(
    top_notes: dict[str, float],
    middle_notes: dict[str, float],
    base_notes: dict[str, float],
    flat_notes: dict[str, float],
    resolver: _EmbeddedTaxonomyResolver,
    notes_voted: bool | None = None,
) -> tuple[dict[str, float], float]:
    """Mirror `ml-pipeline/scripts/features.py` canonical & volatility aggregation exactly."""
    tiers = (
        ("base", base_notes),
        ("middle", middle_notes),
        ("top", top_notes),
        ("flat", flat_notes),
    )
    if notes_voted is None:
        notes_voted = any(w > 0.0 for _, d in tiers for w in d.values())

    canon_weights: dict[str, float] = {}
    vol_num = 0.0
    vol_den = 0.0
    for tier_name, tier_dict in tiers:
        tier_mult = PYRAMID_WEIGHTS[tier_name]
        for raw_name, raw_weight in tier_dict.items():
            cid, vol = resolver.resolve(raw_name)
            if notes_voted:
                comm_factor = 0.25 + 0.75 * (max(0.0, min(100.0, float(raw_weight))) / 100.0)
            else:
                comm_factor = 0.65
            combined = tier_mult * comm_factor
            vol_num += combined * vol
            vol_den += combined
            if cid is not None:
                if cid in canon_weights:
                    canon_weights[cid] = max(canon_weights[cid], combined) + 0.15 * min(
                        canon_weights[cid], combined
                    )
                else:
                    canon_weights[cid] = combined
    return canon_weights, float(vol_num / vol_den) if vol_den > 0.0 else 0.50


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
    """Build a 1-row DataFrame matching the exact ordered schema expected by CatBoost v3."""
    accord_vocab: list[str] = schema["accord_vocab"]
    canon_vocab: list[str] = list(schema.get("canon_vocab") or [])
    note_vocab: list[str] = schema["note_vocab"]
    known_brands: set[str] = set(schema.get("known_brands") or [])
    feature_names: list[str] = schema["feature_names"]
    median_year: float = float(schema["median_release_year"])

    acc_weights = compute_accord_weights(accords)
    note_weights = compute_pyramid_note_weights(
        top_notes, middle_notes, base_notes, flat_notes, notes_voted=notes_voted
    )

    resolver = _get_resolver(schema.get("taxonomy_payload"))
    canon_weights, mean_vol = compute_canonical_note_weights_and_volatility(
        top_notes, middle_notes, base_notes, flat_notes, resolver=resolver, notes_voted=notes_voted
    )
    mean_mw, mean_xlogp, mean_tpsa = compute_weighted_physicochemical_props(
        canon_weights, schema.get("pubchem_molecules_map")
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
        "mean_note_volatility": np.float32(mean_vol),
        "mean_molecular_weight": np.float32(mean_mw),
        "mean_xlogp": np.float32(mean_xlogp),
        "mean_tpsa": np.float32(mean_tpsa),
        "has_tiered_notes": np.int8(1 if (tc or mc or bc) else 0),
        "release_year_filled": np.float32(year if year is not None else median_year),
    }

    for acc in accord_vocab:
        row[f"accord:{acc}"] = np.float32(acc_weights.get(acc, 0.0))
    for cid in canon_vocab:
        row[f"canon:{cid}"] = np.float32(canon_weights.get(cid, 0.0))
    for slug in note_vocab:
        row[f"note:{slug}"] = np.float32(note_weights.get(slug, 0.0))

    return pd.DataFrame([row])[feature_names]
