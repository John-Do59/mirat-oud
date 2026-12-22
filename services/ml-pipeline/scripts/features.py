"""Shared olfactory feature engineering for Mir'at Oud similarity & CatBoost v3 models.

Guarantees identical feature extraction between offline training (`ml-pipeline`)
and online inference (`ml-service`), preventing training-serving skew.
"""

from __future__ import annotations

import json
from collections import Counter
from dataclasses import dataclass, field
from typing import Any

import numpy as np
import pandas as pd

from build_silver import normalize_text, slugify
from config import (
    NOTES_TAXONOMY_PATH,
    OLFACTORY_FAMILIES,
    PUBCHEM_MOLECULES_REF_PATH,
    PYRAMID_WEIGHTS,
)
from taxonomy import NoteTaxonomy, load_taxonomy

CONCENTRATION_TYPES: tuple[str, ...] = (
    "extrait",
    "oil_attar",
    "elixir",
    "edp_intense",
    "parfum",
    "edp",
    "edt",
    "edc",
    "mist",
    "unknown",
)

CATEGORICAL_FEATURES = (
    "olfactory_family",
    "gender",
    "concentration_type",
    "brand_grouped",
)
STRUCTURAL_NUMERIC_FEATURES = (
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
    "mean_molecular_weight",
    "mean_xlogp",
    "mean_tpsa",
    "has_tiered_notes",
    "release_year_filled",
)

DEFAULT_MOLECULAR_WEIGHT = 185.0
DEFAULT_XLOGP = 3.0
DEFAULT_TPSA = 24.0


def load_pubchem_molecules_map(
    ref_path: Any = PUBCHEM_MOLECULES_REF_PATH,
) -> dict[str, list[float]]:
    """Load canonical_id -> [molecular_weight, xlogp, tpsa] from PubChem snapshot."""
    if not ref_path or not ref_path.exists():
        return {}
    payload = json.loads(ref_path.read_text(encoding="utf-8"))
    out: dict[str, list[float]] = {}
    for rec in payload.get("molecules") or []:
        cid = str(rec.get("canonical_id", "")).strip()
        if not cid:
            continue
        mw = float(rec.get("molecular_weight") or DEFAULT_MOLECULAR_WEIGHT)
        xlp = float(rec["xlogp"]) if rec.get("xlogp") is not None else DEFAULT_XLOGP
        tpsa = float(rec["tpsa"]) if rec.get("tpsa") is not None else DEFAULT_TPSA
        out[cid] = [mw, xlp, tpsa]
    return out


def compute_weighted_physicochemical_props(
    canon_weights: dict[str, float],
    molecules_map: dict[str, list[float]] | None,
) -> tuple[float, float, float]:
    """Compute pyramid-weighted mean (MolecularWeight, XLogP, TPSA) from PubChem constants."""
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
    """Combine pyramid tier weights (Base 0.50 / Heart 0.35 / Top 0.15) with community weights."""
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
                slug_display[note_slug] = raw_name

    return slug_weights, slug_display


def compute_canonical_note_weights_and_volatility(
    top_notes: dict[str, float],
    middle_notes: dict[str, float],
    base_notes: dict[str, float],
    flat_notes: dict[str, float],
    taxonomy: NoteTaxonomy,
    notes_voted: bool | None = None,
    pyramid_weights: dict[str, float] = PYRAMID_WEIGHTS,
) -> tuple[dict[str, float], float]:
    """Compute pyramid-weighted canonical concept strengths and weighted mean volatility."""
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
        tier_mult = pyramid_weights[tier_name]
        for raw_name, raw_weight in tier_dict.items():
            resolved = taxonomy.resolve(raw_name)
            if notes_voted:
                comm_factor = 0.25 + 0.75 * (max(0.0, min(100.0, float(raw_weight))) / 100.0)
            else:
                comm_factor = 0.65
            combined = tier_mult * comm_factor

            vol_num += combined * resolved.volatility_score
            vol_den += combined

            if resolved.is_mapped:
                cid = resolved.canonical_id
                if cid in canon_weights:
                    canon_weights[cid] = max(canon_weights[cid], combined) + 0.15 * min(
                        canon_weights[cid], combined
                    )
                else:
                    canon_weights[cid] = combined

    mean_vol = (vol_num / vol_den) if vol_den > 0.0 else 0.50
    return canon_weights, float(mean_vol)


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
    """Ordered schema persisted alongside CatBoost v3 models for SHAP & serving."""

    accord_vocab: list[str]
    note_vocab: list[str]
    known_brands: list[str]
    note_display_names: dict[str, str]
    feature_names: list[str]
    categorical_features: list[str]
    human_labels: dict[str, str]
    median_release_year: float
    canon_vocab: list[str] = field(default_factory=list)
    taxonomy_payload: dict[str, Any] | None = None
    pubchem_molecules_map: dict[str, list[float]] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "accord_vocab": self.accord_vocab,
            "note_vocab": self.note_vocab,
            "canon_vocab": self.canon_vocab,
            "known_brands": self.known_brands,
            "note_display_names": self.note_display_names,
            "feature_names": self.feature_names,
            "categorical_features": self.categorical_features,
            "human_labels": self.human_labels,
            "median_release_year": self.median_release_year,
            "taxonomy_payload": self.taxonomy_payload,
            "pubchem_molecules_map": self.pubchem_molecules_map,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> PerformanceFeatureSchema:
        return cls(
            accord_vocab=list(data["accord_vocab"]),
            note_vocab=list(data["note_vocab"]),
            known_brands=list(data["known_brands"]),
            note_display_names=dict(data["note_display_names"]),
            feature_names=list(data["feature_names"]),
            categorical_features=list(data["categorical_features"]),
            human_labels=dict(data["human_labels"]),
            median_release_year=float(data["median_release_year"]),
            canon_vocab=list(data.get("canon_vocab") or []),
            taxonomy_payload=data.get("taxonomy_payload"),
            pubchem_molecules_map=dict(data.get("pubchem_molecules_map") or {}),
        )


def fit_performance_feature_schema(
    df: pd.DataFrame,
    top_n_accords: int = 75,
    top_n_notes: int = 350,
    min_brand_count: int = 5,
    include_brand: bool = True,
) -> PerformanceFeatureSchema:
    """Fit accord, note, canonical concept, and brand vocabularies strictly on the training split."""
    taxonomy = load_taxonomy(NOTES_TAXONOMY_PATH)
    taxonomy_payload = json.loads(NOTES_TAXONOMY_PATH.read_text(encoding="utf-8"))
    pubchem_molecules_map = load_pubchem_molecules_map(PUBCHEM_MOLECULES_REF_PATH)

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
    canon_vocab = sorted(taxonomy.by_id.keys())
    note_display_names = {
        slug: note_display_counts[slug].most_common(1)[0][0]
        for slug in note_vocab
    }

    brand_counts = df["brand_normalized"].fillna("").astype(str).value_counts()
    known_brands = sorted(
        b for b, cnt in brand_counts.items() if b and int(cnt) >= min_brand_count
    )

    cat_features = (
        list(CATEGORICAL_FEATURES)
        if include_brand
        else [c for c in CATEGORICAL_FEATURES if c != "brand_grouped"]
    )
    accord_cols = [f"accord:{name}" for name in accord_vocab]
    canon_cols = [f"canon:{cid}" for cid in canon_vocab]
    note_cols = [f"note:{slug}" for slug in note_vocab]
    feature_names = (
        cat_features
        + list(STRUCTURAL_NUMERIC_FEATURES)
        + accord_cols
        + canon_cols
        + note_cols
    )

    human_labels: dict[str, str] = {
        "olfactory_family": "Famille olfactive",
        "gender": "Genre",
        "concentration_type": "Concentration (Extrait / EDP / EDT / Mist)",
        "brand_grouped": "Signature de la maison",
        "is_oriental_house": "Maison orientale",
        "note_count": "Nombre total de notes",
        "accord_count": "Nombre d'accords",
        "top_note_count": "Nombre de notes de tête",
        "middle_note_count": "Nombre de notes de cœur",
        "base_note_count": "Nombre de notes de fond",
        "base_note_share": "Part des notes de fond (%)",
        "top_note_share": "Part des notes de tête (%)",
        "max_accord_strength": "Intensité accord dominant",
        "mean_note_volatility": "Volatilité moyenne de la formule",
        "mean_molecular_weight": "Masse molaire moyenne des molécules (PubChem)",
        "mean_xlogp": "Lipophilie moléculaire moyenne XLogP (PubChem)",
        "mean_tpsa": "Polarité moléculaire moyenne TPSA (PubChem)",
        "has_tiered_notes": "Pyramide structurée",
        "release_year_filled": "Année de sortie",
    }
    for acc in accord_vocab:
        human_labels[f"accord:{acc}"] = f"Accord : {acc.title()}"
    for cid in canon_vocab:
        entry = taxonomy.by_id[cid]
        human_labels[f"canon:{cid}"] = f"Famille de note : {entry.label_fr}"
    for slug in note_vocab:
        human_labels[f"note:{slug}"] = f"Note : {note_display_names[slug]}"

    years = pd.to_numeric(df["year"], errors="coerce").dropna()
    median_year = float(years.median()) if len(years) else 2018.0

    return PerformanceFeatureSchema(
        accord_vocab=accord_vocab,
        note_vocab=note_vocab,
        canon_vocab=canon_vocab,
        known_brands=known_brands,
        note_display_names=note_display_names,
        feature_names=feature_names,
        categorical_features=cat_features,
        human_labels=human_labels,
        median_release_year=median_year,
        taxonomy_payload=taxonomy_payload,
        pubchem_molecules_map=pubchem_molecules_map,
    )


def build_performance_feature_frame(
    df: pd.DataFrame,
    schema: PerformanceFeatureSchema,
) -> pd.DataFrame:
    """Transform a Gold-formatted DataFrame into the exact CatBoost v3 feature matrix."""
    n_rows = len(df)
    n_accords = len(schema.accord_vocab)
    n_canon = len(schema.canon_vocab)
    n_notes = len(schema.note_vocab)

    taxonomy = load_taxonomy(NOTES_TAXONOMY_PATH)
    accord_to_idx = {name: i for i, name in enumerate(schema.accord_vocab)}
    canon_to_idx = {cid: i for i, cid in enumerate(schema.canon_vocab)}
    note_to_idx = {slug: i for i, slug in enumerate(schema.note_vocab)}
    known_brand_set = set(schema.known_brands)

    accord_mat = np.zeros((n_rows, n_accords), dtype=np.float32)
    canon_mat = np.zeros((n_rows, n_canon), dtype=np.float32)
    note_mat = np.zeros((n_rows, n_notes), dtype=np.float32)
    top_counts = np.zeros(n_rows, dtype=np.int32)
    mid_counts = np.zeros(n_rows, dtype=np.int32)
    base_counts = np.zeros(n_rows, dtype=np.int32)
    base_shares = np.zeros(n_rows, dtype=np.float32)
    top_shares = np.zeros(n_rows, dtype=np.float32)
    max_acc_strengths = np.zeros(n_rows, dtype=np.float32)
    mean_volatilities = np.full(n_rows, 0.50, dtype=np.float32)
    mean_mws = np.full(n_rows, DEFAULT_MOLECULAR_WEIGHT, dtype=np.float32)
    mean_xlogps = np.full(n_rows, DEFAULT_XLOGP, dtype=np.float32)
    mean_tpsas = np.full(n_rows, DEFAULT_TPSA, dtype=np.float32)
    molecules_map = schema.pubchem_molecules_map or load_pubchem_molecules_map(PUBCHEM_MOLECULES_REF_PATH)

    for i, row in enumerate(df.itertuples(index=False)):
        accords = compute_accord_weights(parse_json_dict(row.accords_json))
        if accords:
            max_acc_strengths[i] = max(accords.values())
        for acc_name, val in accords.items():
            j = accord_to_idx.get(acc_name)
            if j is not None:
                accord_mat[i, j] = val

        t_d = parse_json_dict(row.top_notes_json)
        m_d = parse_json_dict(row.middle_notes_json)
        b_d = parse_json_dict(row.base_notes_json)
        f_d = parse_json_dict(row.flat_notes_json)
        tc, mc, bc = len(t_d), len(m_d), len(b_d)
        top_counts[i] = tc
        mid_counts[i] = mc
        base_counts[i] = bc
        tiered_sum = tc + mc + bc
        if tiered_sum > 0:
            base_shares[i] = bc / tiered_sum
            top_shares[i] = tc / tiered_sum

        voted = bool(row.notes_voted)
        note_w, _ = compute_pyramid_note_weights(t_d, m_d, b_d, f_d, notes_voted=voted)
        for slug, val in note_w.items():
            j = note_to_idx.get(slug)
            if j is not None:
                note_mat[i, j] = val

        if n_canon > 0 or "mean_note_volatility" in schema.feature_names:
            c_w, m_vol = compute_canonical_note_weights_and_volatility(
                t_d, m_d, b_d, f_d, taxonomy=taxonomy, notes_voted=voted
            )
            mean_volatilities[i] = m_vol
            mw_v, xlp_v, tpsa_v = compute_weighted_physicochemical_props(c_w, molecules_map)
            mean_mws[i] = mw_v
            mean_xlogps[i] = xlp_v
            mean_tpsas[i] = tpsa_v
            for cid, val in c_w.items():
                j = canon_to_idx.get(cid)
                if j is not None:
                    canon_mat[i, j] = val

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
    if "concentration_type" in df.columns:
        conc = (
            df["concentration_type"]
            .fillna("unknown")
            .astype(str)
            .str.lower()
            .where(lambda s: s.isin(CONCENTRATION_TYPES), "unknown")
            .to_numpy()
        )
    else:
        conc = np.full(n_rows, "unknown", dtype=object)

    years = (
        pd.to_numeric(df["year"], errors="coerce")
        .fillna(schema.median_release_year)
        .to_numpy(dtype=np.float32)
    )

    base_dict: dict[str, Any] = {
        "olfactory_family": olf_fam,
        "gender": gender,
        "concentration_type": conc,
        "is_oriental_house": df["is_oriental_house"].astype(np.int8).to_numpy(),
        "note_count": df["note_count"].fillna(0).to_numpy(dtype=np.int32),
        "accord_count": df["accord_count"].fillna(0).to_numpy(dtype=np.int32),
        "top_note_count": top_counts,
        "middle_note_count": mid_counts,
        "base_note_count": base_counts,
        "base_note_share": base_shares,
        "top_note_share": top_shares,
        "max_accord_strength": max_acc_strengths,
        "mean_note_volatility": mean_volatilities,
        "mean_molecular_weight": mean_mws,
        "mean_xlogp": mean_xlogps,
        "mean_tpsa": mean_tpsas,
        "has_tiered_notes": df["has_tiered_notes"].astype(np.int8).to_numpy(),
        "release_year_filled": years,
    }

    if "brand_grouped" in schema.categorical_features:
        raw_brands = (
            df["brand_normalized"]
            if "brand_normalized" in df.columns
            else df["brand"].map(normalize_text)
        )
        base_dict["brand_grouped"] = np.array(
            [
                b if b in known_brand_set else ("unknown" if not b else "other_house")
                for b in raw_brands.fillna("").astype(str)
            ],
            dtype=object,
        )

    frames = [
        pd.DataFrame(base_dict),
        pd.DataFrame(accord_mat, columns=[f"accord:{a}" for a in schema.accord_vocab]),
    ]
    if n_canon > 0:
        frames.append(pd.DataFrame(canon_mat, columns=[f"canon:{c}" for c in schema.canon_vocab]))
    frames.append(pd.DataFrame(note_mat, columns=[f"note:{n}" for n in schema.note_vocab]))

    result = pd.concat(frames, axis=1)
    return result[schema.feature_names]
