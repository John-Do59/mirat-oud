"""Unsupervised NPMI Oriental Layering Engine + Counterfactual CatBoost/TreeSHAP Simulation."""

from __future__ import annotations

import json
import logging
import math
import time
from pathlib import Path
from typing import Any

import duckdb

from app.schemas import (
    ConcentrationType,
    LayeringNoteBridge,
    LayeringPairInsight,
    LayeringPartnerItem,
    LayeringPerfumeBrief,
    LayeringRitual,
    LayeringScoreBreakdown,
    LayeringSimulateRequest,
    LayeringSimulateResponse,
    LayeringSuggestionsResponse,
    LayeringVerdict,
    OlfactoryFamily,
    PerformancePredictRequest,
)
from app.services.feature_extractor import parse_json_dict
from app.services.performance_predictor import PerformancePredictor

logger = logging.getLogger("mirat_oud.ml_service.layering")

# Physical concentration density rank (higher = heavier oil/extrait fixative, better as Base layer)
CONCENTRATION_WEIGHT: dict[str, int] = {
    "oil_attar": 5,
    "extrait": 4,
    "elixir": 4,
    "parfum": 3,
    "edp_intense": 3,
    "edp": 2,
    "unknown": 2,
    "edt": 1,
    "edc": 0,
    "mist": 0,
}

HEAVY_ACCORDS: frozenset[str] = frozenset(
    {"oud", "amber", "sweet", "vanilla", "warm spicy", "leather", "smoky", "balsamic", "caramel", "tobacco"}
)

VALID_FAMILIES: frozenset[str] = frozenset(
    {"amber_oriental", "woody_spicy", "floral_powdery", "fresh_citrus", "gourmand"}
)
VALID_CONCENTRATIONS: frozenset[str] = frozenset(CONCENTRATION_WEIGHT.keys())


def _clean_float(val: Any) -> float | None:
    if val is None:
        return None
    try:
        f = float(val)
        return None if math.isnan(f) or math.isinf(f) else round(f, 3)
    except (ValueError, TypeError):
        return None


def _clean_int(val: Any) -> int | None:
    if val is None:
        return None
    try:
        f = float(val)
        return None if math.isnan(f) else int(f)
    except (ValueError, TypeError):
        return None


def _merge_weighted_dicts(
    base_dict: dict[str, float],
    top_dict: dict[str, float],
    base_ratio: float,
    *,
    max_items: int = 24,
) -> dict[str, float]:
    """Blend two `{name: weight}` dicts using `base_ratio` and `1 - base_ratio`."""
    top_ratio = 1.0 - base_ratio
    keys = set(base_dict.keys()) | set(top_dict.keys())
    merged: dict[str, float] = {}
    for k in keys:
        val = float(base_dict.get(k, 0.0)) * base_ratio + float(top_dict.get(k, 0.0)) * top_ratio
        if val > 0.5:
            merged[k] = round(min(100.0, val), 2)
    if len(merged) > max_items:
        merged = dict(sorted(merged.items(), key=lambda kv: -kv[1])[:max_items])
    return merged


def _verdict_from_score(harmony_score: float, jaccard_overlap: float) -> tuple[LayeringVerdict, str]:
    if jaccard_overlap >= 0.82:
        return (
            "Doublon Redondant",
            "Ces deux fragrances partagent presque le même ADN : le layering n'apporte pas de nouvelle facette.",
        )
    if harmony_score >= 82.0:
        return (
            "Accord Royal",
            "Synergie olfactive remarquable : notes ponts naturelles, belle dynamique de volatilité et sillage enrichi.",
        )
    if harmony_score >= 70.0:
        return (
            "Synergie Équilibrée",
            "Association harmonieuse et cohérente : les deux sillages se complètent sans se saturer.",
        )
    if harmony_score >= 55.0:
        return (
            "Mariage Audacieux",
            "Contraste assumé entre deux univers distincts — idéal avec un dosage mesuré pour créer une signature unique.",
        )
    return (
        "Association Risquée",
        "Accords peu compatibles ou risque de surcharge olfactive : privilégiez un partenaire avec plus de notes ponts.",
    )


class OrientalLayeringEngine:
    """Unsupervised NPMI co-occurrence affinity engine + CatBoost/SHAP counterfactual layering simulator."""

    def __init__(self, artifacts_dir: Path, duckdb_path: Path | None = None) -> None:
        self._artifact_path = artifacts_dir / "layering_v1" / "affinity_matrix.json"
        self._duckdb_path = duckdb_path
        self._model_version: str = "layering_npmi_v1"
        self._corpus_size: int = 0
        self._note_npmi: dict[str, dict[str, float]] = {}
        self._accord_npmi: dict[str, dict[str, float]] = {}
        self._concept_meta: dict[str, dict[str, Any]] = {}
        self._oriental_index: list[dict[str, Any]] = []
        self._con: duckdb.DuckDBPyConnection | None = None

    @property
    def is_ready(self) -> bool:
        return bool(self._note_npmi and self._concept_meta)

    @property
    def corpus_size(self) -> int:
        return self._corpus_size

    def load(self) -> None:
        if not self._artifact_path.exists():
            logger.warning("Layering NPMI artifact missing at %s; layering engine not ready.", self._artifact_path)
            return

        t0 = time.perf_counter()
        payload = json.loads(self._artifact_path.read_text(encoding="utf-8"))
        self._model_version = str(payload.get("model_version", "layering_npmi_v1"))
        self._corpus_size = int(payload.get("corpus_size", 0))
        self._note_npmi = payload.get("note_npmi") or {}
        self._accord_npmi = payload.get("accord_npmi") or {}
        self._concept_meta = payload.get("concept_meta") or {}

        if self._duckdb_path and self._duckdb_path.exists():
            self._con = duckdb.connect(str(self._duckdb_path), read_only=True)
            self._load_oriental_partner_index()

        logger.info(
            "Loaded OrientalLayeringEngine (%s, %d concepts, %d oriental partners) in %.2fs.",
            self._model_version,
            len(self._concept_meta),
            len(self._oriental_index),
            time.perf_counter() - t0,
        )

    def close(self) -> None:
        if self._con is not None:
            self._con.close()
            self._con = None

    def _compute_mean_volatility(self, canonical_ids: list[str]) -> float:
        vols = [
            float(self._concept_meta[cid]["volatility_score"])
            for cid in canonical_ids
            if cid in self._concept_meta
        ]
        return round(sum(vols) / len(vols), 3) if vols else 0.45

    def _load_oriental_partner_index(self) -> None:
        if self._con is None:
            return
        cur = self._con.cursor()
        try:
            rows = cur.execute(
                """
                SELECT
                    perfume_id, slug, name, brand, year, gender, concentration_type,
                    olfactory_family, canonical_note_ids, accord_names,
                    rating_score, rating_votes, longevity_score, sillage_score,
                    price_per_100ml_eur, price_confidence
                FROM gold.catalog_perfumes
                WHERE is_oriental_house = TRUE
                  AND canonical_note_ids IS NOT NULL
                  AND array_length(canonical_note_ids) >= 2;
                """
            ).fetchall()
        finally:
            cur.close()

        index: list[dict[str, Any]] = []
        valid_concepts = set(self._concept_meta.keys())
        for row in rows:
            cids = [str(c) for c in (row[8] or []) if str(c) in valid_concepts]
            if len(cids) < 2:
                continue
            accords = [str(a).strip().lower() for a in (row[9] or []) if a]
            fam = str(row[7]) if str(row[7]) in VALID_FAMILIES else "amber_oriental"
            conc = str(row[6]) if str(row[6]) in VALID_CONCENTRATIONS else "unknown"
            conf_raw = str(row[15] or "none").lower()
            conf = conf_raw if conf_raw in {"high", "medium", "none"} else "none"
            index.append(
                {
                    "perfume_id": str(row[0]),
                    "slug": str(row[1] or ""),
                    "name": str(row[2] or ""),
                    "brand": str(row[3] or ""),
                    "year": _clean_int(row[4]),
                    "gender": str(row[5] or "unisex"),
                    "concentration_type": conc,
                    "olfactory_family": fam,
                    "canonical_set": frozenset(cids),
                    "accord_set": frozenset(accords),
                    "mean_volatility": self._compute_mean_volatility(cids),
                    "rating_score": _clean_float(row[10]),
                    "rating_votes": _clean_int(row[11]) or 0,
                    "longevity_score": _clean_float(row[12]),
                    "sillage_score": _clean_float(row[13]),
                    "price_per_100ml_eur": _clean_float(row[14]) if conf in {"high", "medium"} else None,
                    "price_confidence": conf,
                }
            )
        self._oriental_index = index

    def _lookup_perfume(self, perfume_id: str) -> dict[str, Any] | None:
        if self._con is None:
            return None
        cur = self._con.cursor()
        try:
            row = cur.execute(
                """
                SELECT
                    perfume_id, name, brand, year, gender, concentration_type,
                    is_oriental_house, olfactory_family,
                    accords_json, top_notes_json, middle_notes_json, base_notes_json, flat_notes_json,
                    canonical_note_ids, accord_names, longevity_score, sillage_score
                FROM gold.catalog_perfumes
                WHERE perfume_id = ?
                LIMIT 1;
                """,
                [perfume_id],
            ).fetchone()
        finally:
            cur.close()
        if row is None:
            return None

        valid_concepts = set(self._concept_meta.keys())
        cids = [str(c) for c in (row[13] or []) if str(c) in valid_concepts]
        acc_names = [str(a).strip().lower() for a in (row[14] or []) if a]
        fam = str(row[7]) if str(row[7]) in VALID_FAMILIES else "amber_oriental"
        conc = str(row[5]) if str(row[5]) in VALID_CONCENTRATIONS else "unknown"
        return {
            "perfume_id": str(row[0]),
            "name": str(row[1] or ""),
            "brand": str(row[2] or ""),
            "year": _clean_int(row[3]),
            "gender": str(row[4] or "unisex") if str(row[4]) in {"male", "female", "unisex"} else "unisex",
            "concentration_type": conc,
            "is_oriental_house": bool(row[6]),
            "olfactory_family": fam,
            "accords": parse_json_dict(row[8]),
            "top_notes": parse_json_dict(row[9]),
            "middle_notes": parse_json_dict(row[10]),
            "base_notes": parse_json_dict(row[11]),
            "flat_notes": parse_json_dict(row[12]),
            "canonical_set": frozenset(cids),
            "accord_set": frozenset(acc_names),
            "mean_volatility": self._compute_mean_volatility(cids),
            "longevity_score": _clean_float(row[15]),
            "sillage_score": _clean_float(row[16]),
        }

    def score_pair(
        self,
        *,
        base_notes: frozenset[str],
        top_notes: frozenset[str],
        base_accords: frozenset[str],
        top_accords: frozenset[str],
        base_vol: float,
        top_vol: float,
        base_conc: str,
        top_conc: str,
        same_id: bool = False,
    ) -> dict[str, Any]:
        """Pure, deterministic NPMI + volatility + bridge + anti-redundancy scorer."""
        shared_notes = sorted(base_notes & top_notes)
        union_notes = base_notes | top_notes
        jaccard = 1.0 if same_id else (len(shared_notes) / len(union_notes) if union_notes else 0.0)

        # 1. Cross-pair NPMI synergy over distinct Base x Top canonical notes & accords
        cross_note_pairs: list[tuple[str, str, float]] = []
        base_only = sorted(base_notes - top_notes) or sorted(base_notes)
        top_only = sorted(top_notes - base_notes) or sorted(top_notes)
        for a in base_only:
            row_a = self._note_npmi.get(a)
            if not row_a:
                continue
            for b in top_only:
                if a == b:
                    continue
                val = row_a.get(b)
                if val is not None:
                    cross_note_pairs.append((a, b, float(val)))

        # Emphasize the strongest positive & negative interactions (top-6 mean + overall mean)
        if cross_note_pairs:
            vals = [v for _, _, v in cross_note_pairs]
            mean_note_npmi = sum(vals) / len(vals)
            top_pos = sorted(vals, reverse=True)[:4]
            top_pos_mean = sum(top_pos) / len(top_pos)
            blended_note_npmi = 0.55 * mean_note_npmi + 0.45 * top_pos_mean
        else:
            blended_note_npmi = 0.0

        accord_vals: list[float] = []
        for a in base_accords:
            row_a = self._accord_npmi.get(a)
            if not row_a:
                continue
            for b in top_accords:
                if a != b and b in row_a:
                    accord_vals.append(float(row_a[b]))
        mean_accord_npmi = sum(accord_vals) / len(accord_vals) if accord_vals else blended_note_npmi

        combined_npmi = 0.70 * blended_note_npmi + 0.30 * mean_accord_npmi
        # Map realistic NPMI range [-0.15 .. +0.26] cleanly into [15 .. 100]
        synergy_score = max(15.0, min(100.0, 56.0 + combined_npmi * 195.0))

        # 2. Bridge notes score (sweet spot: 1..4 shared canonical concepts)
        n_bridges = len(shared_notes)
        if same_id or jaccard >= 0.82:
            bridge_score = 35.0
        elif n_bridges == 0:
            bridge_score = 42.0
        elif n_bridges == 1:
            bridge_score = 78.0
        elif n_bridges <= 4:
            bridge_score = 94.0
        else:
            bridge_score = max(55.0, 94.0 - (n_bridges - 4) * 8.0)

        # 3. Physical volatility & concentration architecture (heavier Base -> lighter Top)
        vol_diff = top_vol - base_vol  # positive = Base is heavier/more fixative than Top (ideal!)
        conc_diff = CONCENTRATION_WEIGHT.get(base_conc, 2) - CONCENTRATION_WEIGHT.get(top_conc, 2)
        if vol_diff >= 0.04:
            vol_score = min(100.0, 84.0 + vol_diff * 55.0)
        elif vol_diff >= -0.05:
            vol_score = 76.0
        else:
            vol_score = max(38.0, 72.0 + vol_diff * 110.0)
        if conc_diff > 0:
            vol_score = min(100.0, vol_score + min(10.0, conc_diff * 4.0))
        elif conc_diff <= -2:
            vol_score = max(35.0, vol_score - 10.0)

        # 4. Anti-redundancy (penalize near-identical duplicates, reward complementary overlap 12%..55%)
        if same_id or jaccard >= 0.82:
            anti_redundancy = 12.0
        elif jaccard >= 0.65:
            anti_redundancy = 48.0
        elif jaccard >= 0.12:
            anti_redundancy = 92.0
        else:
            # Zero/tiny overlap still complementary, slightly riskier transition
            anti_redundancy = 72.0

        harmony = (
            0.40 * synergy_score
            + 0.22 * bridge_score
            + 0.20 * vol_score
            + 0.18 * anti_redundancy
        )
        if same_id or jaccard >= 0.82:
            harmony = min(harmony, 44.0)
        harmony = round(max(5.0, min(99.0, harmony)), 1)

        synergy_pairs = sorted(
            [p for p in cross_note_pairs if p[2] >= 0.06],
            key=lambda x: x[2],
            reverse=True,
        )[:4]
        conflict_pairs = sorted(
            [p for p in cross_note_pairs if p[2] <= -0.07],
            key=lambda x: x[2],
        )[:3]

        should_swap = (vol_diff < -0.09) or (conc_diff <= -2 and vol_diff <= 0.02)

        return {
            "harmony_score": harmony,
            "jaccard": jaccard,
            "shared_notes": shared_notes,
            "synergy_score": round(synergy_score, 1),
            "bridge_score": round(bridge_score, 1),
            "volatility_score": round(vol_score, 1),
            "anti_redundancy": round(anti_redundancy, 1),
            "synergy_pairs": synergy_pairs,
            "conflict_pairs": conflict_pairs,
            "should_swap": should_swap,
            "vol_diff": vol_diff,
            "conc_diff": conc_diff,
        }

    def simulate(
        self,
        request: LayeringSimulateRequest,
        predictor: PerformancePredictor,
    ) -> LayeringSimulateResponse:
        if not self.is_ready:
            raise RuntimeError("Layering NPMI affinity model is not loaded.")

        t0 = time.perf_counter()
        base = self._lookup_perfume(request.base_perfume_id)
        if base is None:
            raise KeyError(f"Base perfume '{request.base_perfume_id}' not found.")
        top = self._lookup_perfume(request.top_perfume_id)
        if top is None:
            raise KeyError(f"Top perfume '{request.top_perfume_id}' not found.")

        scored = self.score_pair(
            base_notes=base["canonical_set"],
            top_notes=top["canonical_set"],
            base_accords=base["accord_set"],
            top_accords=top["accord_set"],
            base_vol=base["mean_volatility"],
            top_vol=top["mean_volatility"],
            base_conc=base["concentration_type"],
            top_conc=top["concentration_type"],
            same_id=(base["perfume_id"] == top["perfume_id"]),
        )

        # Merge olfactory pyramid & accords proportionally for counterfactual CatBoost + TreeSHAP
        ratio = request.base_ratio
        merged_accords = _merge_weighted_dicts(base["accords"], top["accords"], ratio, max_items=16)
        merged_top = _merge_weighted_dicts(base["top_notes"], top["top_notes"], ratio, max_items=12)
        merged_mid = _merge_weighted_dicts(base["middle_notes"], top["middle_notes"], ratio, max_items=12)
        merged_base = _merge_weighted_dicts(base["base_notes"], top["base_notes"], ratio, max_items=14)
        merged_flat = _merge_weighted_dicts(base["flat_notes"], top["flat_notes"], ratio, max_items=14)

        # Effective concentration inherits the stronger fixative tier between the two layers
        eff_conc: ConcentrationType = (
            base["concentration_type"]
            if CONCENTRATION_WEIGHT.get(base["concentration_type"], 2)
            >= CONCENTRATION_WEIGHT.get(top["concentration_type"], 2)
            else top["concentration_type"]
        )
        eff_family: OlfactoryFamily = base["olfactory_family"] if ratio >= 0.5 else top["olfactory_family"]
        eff_gender = base["gender"] if base["gender"] == top["gender"] else "unisex"

        combined_req = PerformancePredictRequest(
            olfactory_family=eff_family,
            gender=eff_gender,
            concentration_type=eff_conc,
            brand=base["brand"] if ratio >= 0.5 else top["brand"],
            is_oriental_house=(base["is_oriental_house"] or top["is_oriental_house"]),
            year=max(base["year"] or 2024, top["year"] or 2024),
            accords=merged_accords,
            top_notes=merged_top,
            middle_notes=merged_mid,
            base_notes=merged_base,
            flat_notes=merged_flat,
            top_shap_drivers=request.top_shap_drivers,
        )
        combined_pred = predictor.predict(combined_req)
        combined_pred.perfume_name = f"{base['name']} × {top['name']}"
        combined_pred.brand = f"{base['brand']} + {top['brand']}"

        # Compare predicted combined performance vs individual catalog/predicted baselines
        base_lon = base["longevity_score"]
        top_lon = top["longevity_score"]
        base_sil = base["sillage_score"]
        top_sil = top["sillage_score"]

        lon_delta_base = round(combined_pred.longevity.score - base_lon, 2) if base_lon is not None else None
        lon_delta_top = round(combined_pred.longevity.score - top_lon, 2) if top_lon is not None else None
        sil_delta_base = round(combined_pred.sillage.score - base_sil, 2) if base_sil is not None else None
        sil_delta_top = round(combined_pred.sillage.score - top_sil, 2) if top_sil is not None else None

        verdict, verdict_summary = _verdict_from_score(scored["harmony_score"], scored["jaccard"])

        # Warnings
        warnings: list[str] = []
        if scored["jaccard"] >= 0.82:
            warnings.append(
                "Profils quasi identiques : vous risquez un simple effet doublon plutôt qu'une nouvelle facette."
            )
        if not scored["shared_notes"]:
            warnings.append(
                "Aucune note pont commune : appliquez la 2e couche plus légèrement pour éviter une coupure olfactive."
            )
        heavy_overlap = (base["accord_set"] & HEAVY_ACCORDS) and (top["accord_set"] & HEAVY_ACCORDS)
        if heavy_overlap and combined_pred.sillage.score >= 2.85:
            warnings.append(
                "Duo très intense (accords riches + fort sillage estimé) : limitez-vous à 2 à 3 pulvérisations au total."
            )
        if scored["conflict_pairs"]:
            a_id, b_id, _ = scored["conflict_pairs"][0]
            a_fr = self._concept_meta.get(a_id, {}).get("label_fr", a_id)
            b_fr = self._concept_meta.get(b_id, {}).get("label_fr", b_id)
            warnings.append(
                f"Contraste atypique détecté entre {a_fr} et {b_fr} (co-occurrence rare sur nos {self._corpus_size:,} créations).".replace(",", " ")
            )

        # Build application ritual
        swap_reason = None
        if scored["should_swap"]:
            swap_reason = (
                f"{top['name']} est plus dense/fixateur que {base['name']} : "
                f"appliquez idéalement {top['name']} en 1re couche pour ancrer le sillage."
            )

        high_intensity = combined_pred.sillage.score >= 2.85
        if base["concentration_type"] == "oil_attar":
            base_dosage = "2 touches d'huile / attar sur les poignets et la nuque"
        elif high_intensity:
            base_dosage = "1 à 2 pulvérisations (base riche)"
        else:
            base_dosage = "2 pulvérisations sur points de pulsation"

        if top["concentration_type"] == "oil_attar":
            top_dosage = "1 touche légère d'attar en finition"
        elif high_intensity:
            top_dosage = "1 pulvérisation aérienne (nuage ou vêtements)"
        else:
            top_dosage = "2 pulvérisations par-dessus"

        first_name = top["name"] if scored["should_swap"] else base["name"]
        second_name = base["name"] if scored["should_swap"] else top["name"]
        ritual = LayeringRitual(
            should_swap_order=scored["should_swap"],
            swap_reason_fr=swap_reason,
            base_dosage_fr=base_dosage,
            top_dosage_fr=top_dosage,
            steps_fr=[
                f"1. Appliquez d'abord {first_name} sur peau hydratée (points de pulsation) pour créer la fondation.",
                "2. Laissez les notes de tête s'évaporer 30 à 45 secondes sans frotter les poignets.",
                f"3. Vaporisez ensuite {second_name} en voile léger par-dessus (ou sur le col / les vêtements) pour révéler le contraste.",
            ],
        )

        bridge_items = [
            LayeringNoteBridge(
                canonical_id=cid,
                label_fr=self._concept_meta[cid]["label_fr"],
                facet_fr=self._concept_meta[cid]["facet_fr"],
                olfactory_family=self._concept_meta[cid]["olfactory_family"],
                orb_color_hex=self._concept_meta[cid]["orb_color_hex"],
                asset_path=self._concept_meta[cid].get("asset_path"),
                volatility_score=float(self._concept_meta[cid]["volatility_score"]),
            )
            for cid in scored["shared_notes"][:6]
            if cid in self._concept_meta
        ]

        synergy_items = [
            LayeringPairInsight(
                base_note_id=a,
                base_note_fr=self._concept_meta.get(a, {}).get("label_fr", a),
                top_note_id=b,
                top_note_fr=self._concept_meta.get(b, {}).get("label_fr", b),
                npmi=round(val, 3),
            )
            for a, b, val in scored["synergy_pairs"]
        ]
        conflict_items = [
            LayeringPairInsight(
                base_note_id=a,
                base_note_fr=self._concept_meta.get(a, {}).get("label_fr", a),
                top_note_id=b,
                top_note_fr=self._concept_meta.get(b, {}).get("label_fr", b),
                npmi=round(val, 3),
            )
            for a, b, val in scored["conflict_pairs"]
        ]

        return LayeringSimulateResponse(
            base_perfume=LayeringPerfumeBrief(
                perfume_id=base["perfume_id"],
                name=base["name"],
                brand=base["brand"],
                olfactory_family=base["olfactory_family"],
                concentration_type=base["concentration_type"],
                is_oriental_house=base["is_oriental_house"],
                mean_volatility=base["mean_volatility"],
                longevity_score=base_lon,
                sillage_score=base_sil,
            ),
            top_perfume=LayeringPerfumeBrief(
                perfume_id=top["perfume_id"],
                name=top["name"],
                brand=top["brand"],
                olfactory_family=top["olfactory_family"],
                concentration_type=top["concentration_type"],
                is_oriental_house=top["is_oriental_house"],
                mean_volatility=top["mean_volatility"],
                longevity_score=top_lon,
                sillage_score=top_sil,
            ),
            base_ratio=ratio,
            harmony_score=scored["harmony_score"],
            verdict=verdict,
            verdict_summary_fr=verdict_summary,
            breakdown=LayeringScoreBreakdown(
                synergy_npmi=scored["synergy_score"],
                bridge_notes=scored["bridge_score"],
                volatility_architecture=scored["volatility_score"],
                anti_redundancy=scored["anti_redundancy"],
            ),
            bridge_notes=bridge_items,
            synergy_pairs=synergy_items,
            conflict_pairs=conflict_items,
            warnings_fr=warnings,
            ritual=ritual,
            combined_prediction=combined_pred,
            longevity_delta_vs_base=lon_delta_base,
            longevity_delta_vs_top=lon_delta_top,
            sillage_delta_vs_base=sil_delta_base,
            sillage_delta_vs_top=sil_delta_top,
            model_version=self._model_version,
            corpus_size=self._corpus_size,
            inference_ms=round((time.perf_counter() - t0) * 1000.0, 2),
        )

    def suggest_partners(
        self,
        perfume_id: str,
        *,
        limit: int = 5,
        prefer_attar_or_extrait: bool = False,
    ) -> LayeringSuggestionsResponse:
        """Scan Oriental catalog in RAM (<20ms) to recommend optimal layering partners."""
        if not self.is_ready:
            raise RuntimeError("Layering NPMI affinity model is not loaded.")

        t0 = time.perf_counter()
        ref = self._lookup_perfume(perfume_id)
        if ref is None:
            raise KeyError(f"Perfume '{perfume_id}' not found.")

        ref_notes = ref["canonical_set"]
        ref_accords = ref["accord_set"]
        ref_vol = ref["mean_volatility"]
        ref_conc = ref["concentration_type"]

        # Only consider well-known Oriental candidates with at least 15 community votes (clean signal)
        scored_candidates: list[tuple[float, dict[str, Any], dict[str, Any], str]] = []
        for cand in self._oriental_index:
            if cand["perfume_id"] == perfume_id:
                continue
            if cand["rating_votes"] < 15:
                continue

            # Determine natural role: heavier/less volatile perfume acts as Base, lighter as Top
            cand_as_base = (
                cand["mean_volatility"] < ref_vol - 0.02
                or CONCENTRATION_WEIGHT.get(cand["concentration_type"], 2)
                > CONCENTRATION_WEIGHT.get(ref_conc, 2)
            )
            if cand_as_base:
                res = self.score_pair(
                    base_notes=cand["canonical_set"],
                    top_notes=ref_notes,
                    base_accords=cand["accord_set"],
                    top_accords=ref_accords,
                    base_vol=cand["mean_volatility"],
                    top_vol=ref_vol,
                    base_conc=cand["concentration_type"],
                    top_conc=ref_conc,
                )
                role = "base"
            else:
                res = self.score_pair(
                    base_notes=ref_notes,
                    top_notes=cand["canonical_set"],
                    base_accords=ref_accords,
                    top_accords=cand["accord_set"],
                    base_vol=ref_vol,
                    top_vol=cand["mean_volatility"],
                    base_conc=ref_conc,
                    top_conc=cand["concentration_type"],
                )
                role = "top"

            # Exclude near-identical dupes (we want complementary layering, not clones!)
            if res["jaccard"] >= 0.72 or res["harmony_score"] < 62.0:
                continue

            rank_score = res["harmony_score"]
            if cand["rating_score"] and cand["rating_score"] >= 4.0:
                rank_score += 2.5
            if prefer_attar_or_extrait and cand["concentration_type"] in {"oil_attar", "extrait", "elixir"}:
                rank_score += 5.0

            scored_candidates.append((rank_score, cand, res, role))

        scored_candidates.sort(key=lambda item: item[0], reverse=True)

        # Diversify by brand (max 1 partner per house when enough candidates exist)
        partners: list[LayeringPartnerItem] = []
        seen_brands: set[str] = set()
        for _, cand, res, role in scored_candidates:
            brand_key = cand["brand"].strip().lower()
            if brand_key in seen_brands and len(scored_candidates) > limit * 3:
                continue
            seen_brands.add(brand_key)

            verdict, _ = _verdict_from_score(res["harmony_score"], res["jaccard"])
            bridges_fr = [
                self._concept_meta[c]["label_fr"]
                for c in res["shared_notes"][:3]
                if c in self._concept_meta
            ]
            top_syn_fr = None
            if res["synergy_pairs"]:
                a, b, _ = res["synergy_pairs"][0]
                top_syn_fr = f"{self._concept_meta.get(a, {}).get('label_fr', a)} × {self._concept_meta.get(b, {}).get('label_fr', b)}"

            partners.append(
                LayeringPartnerItem(
                    perfume_id=cand["perfume_id"],
                    slug=cand["slug"],
                    name=cand["name"],
                    brand=cand["brand"],
                    year=cand["year"],
                    gender=cand["gender"],
                    concentration_type=cand["concentration_type"],
                    olfactory_family=cand["olfactory_family"],
                    harmony_score=res["harmony_score"],
                    verdict=verdict,
                    recommended_role=role,
                    bridge_notes_fr=bridges_fr,
                    top_synergy_fr=top_syn_fr,
                    rating_score=cand["rating_score"],
                    longevity_score=cand["longevity_score"],
                    sillage_score=cand["sillage_score"],
                    price_per_100ml_eur=cand["price_per_100ml_eur"],
                    price_confidence=cand["price_confidence"],
                )
            )
            if len(partners) >= limit:
                break

        return LayeringSuggestionsResponse(
            reference_perfume_id=ref["perfume_id"],
            reference_name=ref["name"],
            reference_brand=ref["brand"],
            partners=partners,
            total_candidates_scanned=len(self._oriental_index),
            inference_ms=round((time.perf_counter() - t0) * 1000.0, 2),
        )
