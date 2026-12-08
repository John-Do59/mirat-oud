"""CatBoost + Native Exact TreeSHAP Performance Predictor for `ml-service`."""

from __future__ import annotations

import logging
import math
import time
from pathlib import Path
from typing import Any

import duckdb
import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor, Pool

from app.schemas import (
    PerformancePredictRequest,
    PerformancePredictResponse,
    PerformanceScorePrediction,
    SeasonalityPrediction,
    ShapDriver,
)
from app.services.feature_extractor import build_single_feature_frame, parse_json_dict

logger = logging.getLogger("mirat_oud.ml_service.performance")

SEASON_NAMES = ("winter", "spring", "summer", "autumn")


def _longevity_label(score: float) -> str:
    if score < 1.8:
        return "Très faible"
    if score < 2.6:
        return "Faible"
    if score < 3.4:
        return "Modérée"
    if score < 4.2:
        return "Longue tenue"
    return "Éternelle"


def _sillage_label(score: float) -> str:
    if score < 1.7:
        return "Intime"
    if score < 2.4:
        return "Modéré"
    if score < 3.1:
        return "Fort"
    return "Énorme"


class PerformancePredictor:
    """Loads CatBoost Longevity, Sillage, and Seasonality models + exact TreeSHAP."""

    def __init__(self, artifacts_dir: Path, duckdb_path: Path | None = None) -> None:
        self._perf_dir = artifacts_dir / "performance"
        self._duckdb_path = duckdb_path
        self._lon_model: CatBoostRegressor | None = None
        self._sil_model: CatBoostRegressor | None = None
        self._sea_model: CatBoostRegressor | None = None
        self._schema: dict[str, Any] | None = None
        self._con: duckdb.DuckDBPyConnection | None = None

    @property
    def is_ready(self) -> bool:
        return (
            self._lon_model is not None
            and self._sil_model is not None
            and self._sea_model is not None
            and self._schema is not None
        )

    @property
    def duckdb_ready(self) -> bool:
        return self._con is not None

    def load(self) -> None:
        lon_path = self._perf_dir / "longevity_catboost.cbm"
        sil_path = self._perf_dir / "sillage_catboost.cbm"
        sea_path = self._perf_dir / "seasonality_catboost.cbm"
        schema_path = self._perf_dir / "feature_schema.joblib"

        if not (lon_path.exists() and sil_path.exists() and sea_path.exists() and schema_path.exists()):
            logger.warning("CatBoost artifacts missing in %s; predictor not ready.", self._perf_dir)
            return

        t0 = time.perf_counter()
        self._schema = joblib.load(schema_path)

        self._lon_model = CatBoostRegressor()
        self._lon_model.load_model(str(lon_path))

        self._sil_model = CatBoostRegressor()
        self._sil_model.load_model(str(sil_path))

        self._sea_model = CatBoostRegressor()
        self._sea_model.load_model(str(sea_path))

        if self._duckdb_path and self._duckdb_path.exists():
            self._con = duckdb.connect(str(self._duckdb_path), read_only=True)

        logger.info(
            "Loaded CatBoost PerformancePredictor in %.2fs (%d features, duckdb=%s).",
            time.perf_counter() - t0,
            len(self._schema["feature_names"]),
            self._con is not None,
        )

    def close(self) -> None:
        if self._con is not None:
            self._con.close()
            self._con = None

    def _lookup_perfume_from_duckdb(self, perfume_id: str) -> dict[str, Any] | None:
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
                    notes_voted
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

        year_val = row[3]
        clean_year = (
            int(year_val)
            if year_val is not None and not (isinstance(year_val, float) and math.isnan(year_val))
            else None
        )
        return {
            "perfume_id": str(row[0]),
            "perfume_name": str(row[1]),
            "brand": str(row[2]),
            "year": clean_year,
            "gender": str(row[4] or "unisex"),
            "concentration_type": str(row[5] or "unknown"),
            "is_oriental_house": bool(row[6]),
            "olfactory_family": str(row[7]),
            "accords": parse_json_dict(row[8]),
            "top_notes": parse_json_dict(row[9]),
            "middle_notes": parse_json_dict(row[10]),
            "base_notes": parse_json_dict(row[11]),
            "flat_notes": parse_json_dict(row[12]),
            "notes_voted": bool(row[13]),
        }

    def _extract_shap_drivers(
        self,
        model: CatBoostRegressor,
        pool: Pool,
        X_row: pd.DataFrame,
        top_k: int,
    ) -> tuple[float, list[ShapDriver]]:
        assert self._schema is not None
        shap_row = model.get_feature_importance(pool, type="ShapValues")[0]
        base_value = float(shap_row[-1])
        contribs = shap_row[:-1]

        feature_names: list[str] = self._schema["feature_names"]
        cat_features = set(self._schema["categorical_features"])
        human_labels: dict[str, str] = self._schema["human_labels"]
        row_series = X_row.iloc[0]

        active_indices = [
            i
            for i, fname in enumerate(feature_names)
            if fname in cat_features or float(row_series[fname]) > 0.0
        ]
        ranked = sorted(active_indices, key=lambda i: abs(float(contribs[i])), reverse=True)[:top_k]

        drivers = [
            ShapDriver(
                feature=feature_names[i],
                label=human_labels.get(feature_names[i], feature_names[i]),
                shap_impact=round(float(contribs[i]), 4),
                direction="positive" if float(contribs[i]) >= 0.0 else "negative",
            )
            for i in ranked
        ]
        return round(base_value, 4), drivers

    def predict(self, request: PerformancePredictRequest) -> PerformancePredictResponse | None:
        if not self.is_ready:
            raise RuntimeError("PerformancePredictor is not loaded.")
        assert (
            self._lon_model is not None
            and self._sil_model is not None
            and self._sea_model is not None
            and self._schema is not None
        )

        t0 = time.perf_counter()
        perfume_name: str | None = None
        brand: str | None = None

        if request.perfume_id:
            record = self._lookup_perfume_from_duckdb(request.perfume_id)
            if record is None:
                return None
            perfume_name = record["perfume_name"]
            brand = record["brand"]
            olfactory_family = record["olfactory_family"]
            gender = record["gender"]
            concentration_type = record["concentration_type"]
            is_oriental_house = record["is_oriental_house"]
            year = record["year"]
            accords = record["accords"]
            top_notes = record["top_notes"]
            middle_notes = record["middle_notes"]
            base_notes = record["base_notes"]
            flat_notes = record["flat_notes"]
            notes_voted: bool | None = record["notes_voted"]
        else:
            brand = request.brand
            olfactory_family = request.olfactory_family
            gender = request.gender
            concentration_type = request.concentration_type
            is_oriental_house = request.is_oriental_house
            year = request.year
            accords = request.accords
            top_notes = request.top_notes
            middle_notes = request.middle_notes
            base_notes = request.base_notes
            flat_notes = request.flat_notes
            notes_voted = None

        X_row = build_single_feature_frame(
            olfactory_family=olfactory_family,
            gender=gender,
            concentration_type=concentration_type,
            brand=brand,
            is_oriental_house=is_oriental_house,
            year=year,
            accords=accords,
            top_notes=top_notes,
            middle_notes=middle_notes,
            base_notes=base_notes,
            flat_notes=flat_notes,
            notes_voted=notes_voted,
            schema=self._schema,
        )
        pool = Pool(X_row, cat_features=self._schema["categorical_features"])

        # 1. Longevity + TreeSHAP
        lon_score = float(np.clip(self._lon_model.predict(pool)[0], 1.0, 5.0))
        lon_base, lon_drivers = self._extract_shap_drivers(
            self._lon_model, pool, X_row, top_k=request.top_shap_drivers
        )

        # 2. Sillage + TreeSHAP
        sil_score = float(np.clip(self._sil_model.predict(pool)[0], 1.0, 4.0))
        sil_base, sil_drivers = self._extract_shap_drivers(
            self._sil_model, pool, X_row, top_k=request.top_shap_drivers
        )

        # 3. Seasonality + Day/Night MultiRMSE
        raw_sea = np.clip(self._sea_model.predict(pool)[0], 0.0, 1.0)
        sea_probs = raw_sea[:4]
        sea_sum = float(sea_probs.sum())
        if sea_sum > 1e-6:
            sea_probs = sea_probs / sea_sum
        else:
            sea_probs = np.array([0.25, 0.25, 0.25, 0.25], dtype=np.float64)

        night_prob = float(np.clip(raw_sea[4], 0.0, 1.0))
        day_prob = 1.0 - night_prob
        dom_season = SEASON_NAMES[int(np.argmax(sea_probs))]
        dom_daypart = "night" if night_prob >= 0.5 else "day"

        return PerformancePredictResponse(
            perfume_id=request.perfume_id,
            perfume_name=perfume_name,
            brand=brand,
            olfactory_family=olfactory_family,
            longevity=PerformanceScorePrediction(
                score=round(lon_score, 3),
                scale_min=1.0,
                scale_max=5.0,
                label=_longevity_label(lon_score),
                base_value=lon_base,
                shap_drivers=lon_drivers,
            ),
            sillage=PerformanceScorePrediction(
                score=round(sil_score, 3),
                scale_min=1.0,
                scale_max=4.0,
                label=_sillage_label(sil_score),
                base_value=sil_base,
                shap_drivers=sil_drivers,
            ),
            seasonality=SeasonalityPrediction(
                winter_pct=round(float(sea_probs[0]) * 100.0, 1),
                spring_pct=round(float(sea_probs[1]) * 100.0, 1),
                summer_pct=round(float(sea_probs[2]) * 100.0, 1),
                autumn_pct=round(float(sea_probs[3]) * 100.0, 1),
                dominant_season=dom_season,
                day_pct=round(day_prob * 100.0, 1),
                night_pct=round(night_prob * 100.0, 1),
                dominant_daypart=dom_daypart,
            ),
            inference_ms=round((time.perf_counter() - t0) * 1000.0, 2),
            cached=False,
        )
