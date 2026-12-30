"""Thread-safe DuckDB read-only repository for Mir'at Oud Catalog API."""

from __future__ import annotations

import json
import logging
import math
import re
import unicodedata
from pathlib import Path
from typing import Any

import duckdb

from app.schemas import (
    AccordItem,
    CommunityMetrics,
    FamilyDistributionItem,
    HouseMetadata,
    NoteCatalogItem,
    NoteItem,
    NoteMoleculeItem,
    OlfactoryPyramid,
    OrientalHouseSummary,
    PaginatedPerfumesResponse,
    PerfumeDetail,
    PerfumeSummary,
    PriceEstimate,
    SeasonProfile,
)

logger = logging.getLogger("mirat_oud.catalog_api.repo")

_WHITESPACE_RE = re.compile(r"\s+")
_SLUG_RE = re.compile(r"[^a-z0-9]+")

_QUERY_ABBREVIATIONS: dict[str, list[str]] = {
    "ysl": ["yves", "saint", "laurent"],
    "pdm": ["parfums", "marly"],
    "mfk": ["maison", "francis", "kurkdjian"],
    "tf": ["tom", "ford"],
    "jpg": ["jean", "paul", "gaultier"],
    "lv": ["louis", "vuitton"],
    "adg": ["acqua", "gio"],
    "br540": ["baccarat", "rouge", "540"],
    "ch": ["carolina", "herrera"],
    "ck": ["calvin", "klein"],
}

_QUERY_STOPWORDS: frozenset[str] = frozenset(
    {"de", "du", "des", "par", "by", "for", "pour", "of", "the", "l", "d"}
)

SORT_ORDER_SQL: dict[str, str] = {
    "popularity": "popularity_magnitude DESC, rating_votes DESC",
    "rating": "CASE WHEN rating_votes >= 5 THEN rating_score ELSE -1 END DESC, rating_votes DESC",
    "longevity": "CASE WHEN longevity_votes >= 10 THEN longevity_score ELSE -1 END DESC, longevity_votes DESC",
    "sillage": "CASE WHEN sillage_votes >= 10 THEN sillage_score ELSE -1 END DESC, sillage_votes DESC",
    "year": "COALESCE(year, 0) DESC, popularity_magnitude DESC",
}


def _normalize_query(text: str, *, expand_abbreviations: bool = True) -> list[str]:
    """Normalize user search input identically to Silver `search_text` and split into tokens.

    Expands well-known perfumery house abbreviations (YSL, PdM, MFK, JPG...) and strips
    filler connectors (de, par, by, pour...) when meaningful tokens remain.
    """
    decomposed = unicodedata.normalize("NFKD", text.strip())
    ascii_like = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    cleaned = re.sub(r"['’`\-_/]", " ", ascii_like.lower())
    cleaned = _WHITESPACE_RE.sub(" ", cleaned).strip()
    raw_tokens = [tok for tok in cleaned.split(" ") if tok]

    expanded: list[str] = []
    for tok in raw_tokens:
        if expand_abbreviations and tok in _QUERY_ABBREVIATIONS:
            expanded.extend(_QUERY_ABBREVIATIONS[tok])
        else:
            expanded.append(tok)

    meaningful = [tok for tok in expanded if tok not in _QUERY_STOPWORDS]
    # Deduplicate preserving order
    seen: set[str] = set()
    result: list[str] = []
    for tok in meaningful or expanded:
        if tok not in seen:
            seen.add(tok)
            result.append(tok)
    return result


def _slugify(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value.strip())
    ascii_like = "".join(ch for ch in decomposed if not unicodedata.combining(ch)).lower()
    return _SLUG_RE.sub("-", ascii_like).strip("-")


def _clean_float(val: Any) -> float | None:
    if val is None:
        return None
    try:
        f = float(val)
        return None if math.isnan(f) or math.isinf(f) else round(f, 4)
    except (ValueError, TypeError):
        return None


def _clean_pct(val: Any) -> float | None:
    """Normalize a 0..1 DuckDB fraction (or 0..100 percentage) to a 0..100 percentage."""
    f = _clean_float(val)
    if f is None:
        return None
    pct = f * 100.0 if 0.0 <= f <= 1.0 else f
    return round(max(0.0, min(100.0, pct)), 1)


def _clean_int(val: Any, default: int = 0) -> int:
    if val is None:
        return default
    try:
        f = float(val)
        return default if math.isnan(f) else int(f)
    except (ValueError, TypeError):
        return default


def _parse_json_dict(raw: Any) -> dict[str, float]:
    if not raw:
        return {}
    if isinstance(raw, dict):
        return {str(k): float(v) for k, v in raw.items()}
    try:
        parsed = json.loads(str(raw))
        return {str(k): float(v) for k, v in parsed.items()} if isinstance(parsed, dict) else {}
    except (ValueError, TypeError):
        return {}


def _build_price_estimate(
    estimated_price_eur: Any,
    price_per_100ml_eur: Any,
    price_min_eur: Any,
    price_max_eur: Any,
    sample_count: Any,
    confidence: Any,
) -> PriceEstimate | None:
    p100 = _clean_float(price_per_100ml_eur)
    conf = str(confidence or "none").lower()
    if p100 is None or conf not in {"high", "medium"}:
        return None
    est = _clean_float(estimated_price_eur)
    pmin = _clean_float(price_min_eur)
    pmax = _clean_float(price_max_eur)
    return PriceEstimate(
        estimated_price_eur=round(est, 2) if est is not None else round(p100, 2),
        price_per_100ml_eur=round(p100, 2),
        price_min_eur=round(pmin, 2) if pmin is not None else None,
        price_max_eur=round(pmax, 2) if pmax is not None else None,
        sample_count=_clean_int(sample_count, 0),
        confidence=conf,
    )


def _build_note_items(
    notes_dict: dict[str, float],
    notes_meta_by_slug: dict[str, dict[str, Any]] | None = None,
) -> list[NoteItem]:
    items: list[NoteItem] = []
    meta_map = notes_meta_by_slug or {}
    for name, weight in sorted(notes_dict.items(), key=lambda x: -x[1]):
        slug = _slugify(name)
        meta = meta_map.get(slug)
        items.append(
            NoteItem(
                name=name,
                slug=slug,
                weight=round(max(0.0, min(100.0, float(weight))), 2),
                asset_path=str(meta["asset_path"]) if meta and meta.get("asset_path") else f"/ingredients/{slug}.webp",
                canonical_id=meta.get("canonical_id") if meta else None,
                label_fr=meta.get("label_fr") if meta else None,
                facet_fr=meta.get("facet_fr") if meta else None,
                olfactory_family=meta.get("olfactory_family") if meta else None,
                orb_color_hex=meta.get("orb_color_hex") if meta else None,
                material_origin=meta.get("material_origin") if meta else None,
                scent_description=meta.get("scent_description") if meta else None,
            )
        )
    return items


class DuckDBCatalogRepository:
    """Read-only DuckDB access layer over `gold/mirat_oud.duckdb`.

    Uses a per-call `.cursor()` clone so multiple `asyncio.to_thread()` workers
    can safely execute concurrent read queries against the shared connection.
    """

    def __init__(self, duckdb_path: Path) -> None:
        self._duckdb_path = duckdb_path
        self._con: duckdb.DuckDBPyConnection | None = None
        self._catalog_count: int = 0
        self._notes_meta_by_slug: dict[str, dict[str, Any]] = {}
        self._note_molecules_by_id: dict[str, NoteMoleculeItem] = {}
        self._houses_meta_by_brand: dict[str, HouseMetadata] = {}

    @property
    def is_ready(self) -> bool:
        return self._con is not None

    @property
    def catalog_count(self) -> int:
        return self._catalog_count

    def connect(self) -> None:
        if not self._duckdb_path.exists():
            logger.warning("DuckDB warehouse not found at %s.", self._duckdb_path)
            self._con = None
            return
        self._con = duckdb.connect(str(self._duckdb_path), read_only=True)
        row = self._con.execute("SELECT COUNT(*) FROM gold.catalog_perfumes;").fetchone()
        self._catalog_count = int(row[0]) if row else 0
        self._notes_meta_by_slug = {}
        self._note_molecules_by_id = {}
        self._houses_meta_by_brand = {}
        try:
            note_rows = self._con.execute(
                """
                SELECT
                    note_slug, canonical_id, label_fr, facet_fr,
                    olfactory_family, orb_color_hex, asset_path,
                    material_origin, material_family, scent_description
                FROM gold.notes_catalog;
                """
            ).fetchall()
            for r in note_rows:
                self._notes_meta_by_slug[str(r[0])] = {
                    "canonical_id": str(r[1]) if r[1] else None,
                    "label_fr": str(r[2]) if r[2] else None,
                    "facet_fr": str(r[3]) if r[3] else None,
                    "olfactory_family": str(r[4]) if r[4] else None,
                    "orb_color_hex": str(r[5]) if r[5] else None,
                    "asset_path": str(r[6]) if r[6] else None,
                    "material_origin": str(r[7]) if len(r) > 7 and r[7] else None,
                    "material_family": str(r[8]) if len(r) > 8 and r[8] else None,
                    "scent_description": str(r[9]) if len(r) > 9 and r[9] else None,
                }
        except Exception as exc:
            logger.warning("Notes canonical metadata not available in DuckDB: %s", exc)

        try:
            mol_cols = {row[0].lower() for row in self._con.execute("DESCRIBE gold.note_molecules;").fetchall()}
            has_pyrfume_cols = {"inchikey", "cas_number", "pyrfume_descriptors"}.issubset(mol_cols)
            if has_pyrfume_cols:
                mol_rows = self._con.execute(
                    """
                    SELECT
                        canonical_id, label_fr, olfactory_family, default_tier,
                        volatility_score, pubchem_cid, molecule_name,
                        molecular_formula, molecular_weight, xlogp, tpsa, source,
                        inchikey, cas_number, pyrfume_descriptors
                    FROM gold.note_molecules
                    ORDER BY canonical_id;
                    """
                ).fetchall()
            else:
                mol_rows = self._con.execute(
                    """
                    SELECT
                        canonical_id, label_fr, olfactory_family, default_tier,
                        volatility_score, pubchem_cid, molecule_name,
                        molecular_formula, molecular_weight, xlogp, tpsa, source
                    FROM gold.note_molecules
                    ORDER BY canonical_id;
                    """
                ).fetchall()
            for r in mol_rows:
                item = NoteMoleculeItem(
                    canonical_id=str(r[0]),
                    label_fr=str(r[1]),
                    olfactory_family=str(r[2]) if r[2] else None,
                    default_tier=str(r[3] or "middle"),
                    volatility_score=float(r[4]) if r[4] is not None else 0.5,
                    pubchem_cid=int(r[5]),
                    molecule_name=str(r[6]),
                    molecular_formula=str(r[7]) if r[7] else None,
                    molecular_weight=_clean_float(r[8]),
                    xlogp=_clean_float(r[9]),
                    tpsa=_clean_float(r[10]),
                    source=str(r[11] or "PubChem PUG-REST (NIH) + Pyrfume (GoodScents)"),
                    inchikey=str(r[12]) if len(r) > 12 and r[12] else None,
                    cas_number=str(r[13]) if len(r) > 13 and r[13] else None,
                    pyrfume_descriptors=str(r[14]) if len(r) > 14 and r[14] else None,
                )
                self._note_molecules_by_id[item.canonical_id] = item
        except Exception as exc:
            logger.warning("PubChem note_molecules table not available in DuckDB: %s", exc)

        try:
            house_rows = self._con.execute(
                """
                SELECT
                    brand_normalized, house_id, house_name, country,
                    founded_year, house_type, portrait, scento_perfume_count, attribution
                FROM gold.houses_metadata
                ORDER BY house_name;
                """
            ).fetchall()
            for r in house_rows:
                fy = r[4]
                founded = (
                    int(fy)
                    if fy is not None and not (isinstance(fy, float) and math.isnan(fy))
                    else None
                )
                hm = HouseMetadata(
                    brand_normalized=str(r[0]),
                    house_id=str(r[1]),
                    house_name=str(r[2]),
                    country=str(r[3]) if r[3] else None,
                    founded_year=founded,
                    house_type=str(r[5]) if r[5] else None,
                    portrait=str(r[6]) if r[6] else None,
                    scento_perfume_count=_clean_int(r[7], 0),
                    attribution=str(r[8] or "Scento (CC BY 4.0)"),
                )
                self._houses_meta_by_brand[hm.brand_normalized] = hm
        except Exception as exc:
            logger.warning("Scento houses_metadata table not available in DuckDB: %s", exc)

        logger.info(
            "Connected to DuckDB warehouse %s (%d perfumes, %d notes, %d PubChem molecules, %d Scento houses).",
            self._duckdb_path,
            self._catalog_count,
            len(self._notes_meta_by_slug),
            len(self._note_molecules_by_id),
            len(self._houses_meta_by_brand),
        )

    def close(self) -> None:
        if self._con is not None:
            self._con.close()
            self._con = None

    def _cursor(self) -> duckdb.DuckDBPyConnection:
        if self._con is None:
            raise RuntimeError("DuckDB warehouse is not initialized.")
        return self._con.cursor()

    def _row_to_summary(self, row: tuple[Any, ...]) -> PerfumeSummary:
        accords_list = row[9] if isinstance(row[9], list) else []
        year_val = row[4]
        pricing = (
            _build_price_estimate(row[16], row[17], row[18], row[19], row[20], row[21])
            if len(row) >= 22
            else None
        )
        return PerfumeSummary(
            perfume_id=str(row[0]),
            slug=str(row[1] or ""),
            name=str(row[2] or ""),
            brand=str(row[3] or ""),
            year=int(year_val) if year_val is not None and not (isinstance(year_val, float) and math.isnan(year_val)) else None,
            gender=str(row[5] or "unisex"),
            concentration_type=str(row[6] or "unknown"),
            is_oriental_house=bool(row[7]),
            olfactory_family=str(row[8]),
            top_accords=[str(a) for a in accords_list[:4]],
            rating_score=_clean_float(row[10]),
            rating_votes=_clean_int(row[11]),
            longevity_score=_clean_float(row[12]),
            sillage_score=_clean_float(row[13]),
            dominant_season=str(row[14]) if row[14] is not None else None,
            popularity_magnitude=_clean_int(row[15]),
            pricing=pricing,
        )

    def search_perfumes(
        self,
        q: str | None = None,
        olfactory_family: str | None = None,
        is_oriental_house: bool | None = None,
        gender: str | None = None,
        concentration_type: str | None = None,
        brand: str | None = None,
        min_year: int | None = None,
        max_year: int | None = None,
        max_price_eur: float | None = None,
        sort_by: str = "popularity",
        limit: int = 20,
        offset: int = 0,
    ) -> PaginatedPerfumesResponse:
        filter_clauses: list[str] = []
        filter_params: list[Any] = []

        if olfactory_family:
            filter_clauses.append("olfactory_family = ?")
            filter_params.append(olfactory_family)

        if is_oriental_house is not None:
            filter_clauses.append("is_oriental_house = ?")
            filter_params.append(is_oriental_house)

        if gender:
            filter_clauses.append("gender = ?")
            filter_params.append(gender.lower())

        if concentration_type:
            filter_clauses.append("concentration_type = ?")
            filter_params.append(concentration_type.lower())

        if brand:
            brand_tokens = _normalize_query(brand, expand_abbreviations=True)
            for tok in brand_tokens:
                filter_clauses.append("brand_normalized LIKE ?")
                filter_params.append(f"%{tok}%")

        if min_year is not None:
            filter_clauses.append("year >= ?")
            filter_params.append(min_year)

        if max_year is not None:
            filter_clauses.append("year <= ?")
            filter_params.append(max_year)

        if max_price_eur is not None:
            filter_clauses.append(
                "price_per_100ml_eur IS NOT NULL AND price_confidence IN ('high', 'medium') AND price_per_100ml_eur <= ?"
            )
            filter_params.append(max_price_eur)

        tokens = _normalize_query(q) if q else []
        clauses = list(filter_clauses)
        params = list(filter_params)

        for tok in tokens:
            clauses.append("replace(replace(search_text, '''', ' '), '-', ' ') LIKE ?")
            params.append(f"%{tok}%")

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        order_sql = SORT_ORDER_SQL.get(sort_by, SORT_ORDER_SQL["popularity"])

        cur = self._cursor()
        try:
            total = int(
                cur.execute(
                    f"SELECT COUNT(*) FROM gold.catalog_perfumes {where_sql};",
                    params,
                ).fetchone()[0]
            )
            if total > 0 or not tokens:
                rows = cur.execute(
                    f"""
                    SELECT
                        perfume_id, slug, name, brand, year, gender, concentration_type,
                        is_oriental_house, olfactory_family, accord_names,
                        rating_score, rating_votes, longevity_score, sillage_score,
                        dominant_season, popularity_magnitude,
                        estimated_price_eur, price_per_100ml_eur, price_min_eur,
                        price_max_eur, price_sample_count, price_confidence
                    FROM gold.catalog_perfumes
                    {where_sql}
                    ORDER BY {order_sql}
                    LIMIT ? OFFSET ?;
                    """,
                    [*params, limit, offset],
                ).fetchall()
            else:
                # Stage 2: Typo-tolerant fuzzy token fallback (handles e.g. "la nuite de l homme de yves saint laurent")
                active_tokens = tokens[:8]
                prefix_clauses: list[str] = []
                prefix_params: list[Any] = []
                for tok in active_tokens:
                    pref = tok[:3] if len(tok) >= 3 else tok
                    prefix_clauses.append("instr(st, ?) > 0")
                    prefix_params.append(pref)

                score_exprs: list[str] = []
                score_params: list[Any] = []
                for tok in active_tokens:
                    if len(tok) >= 4:
                        max_dist = 2 if len(tok) >= 6 else 1
                        score_exprs.append(
                            "(CASE WHEN instr(st, ?) > 0 THEN 1.0 "
                            f"WHEN list_bool_or(list_transform(str_split(st, ' '), lambda w: damerau_levenshtein(w, ?) <= {max_dist})) THEN 0.85 "
                            "ELSE 0.0 END)"
                        )
                        score_params.extend([tok, tok])
                    else:
                        score_exprs.append("(CASE WHEN instr(st, ?) > 0 THEN 1.0 ELSE 0.0 END)")
                        score_params.append(tok)

                min_score = max(0.85, len(active_tokens) * 0.72)
                base_where = f"WHERE {' AND '.join(filter_clauses)}" if filter_clauses else ""
                pref_where = f"WHERE {' OR '.join(prefix_clauses)}" if prefix_clauses else ""
                sum_expr = " + ".join(score_exprs)

                fuzzy_cte = f"""
                WITH base AS (
                    SELECT
                        perfume_id, slug, name, brand, year, gender, concentration_type,
                        is_oriental_house, olfactory_family, accord_names,
                        rating_score, rating_votes, longevity_score, sillage_score,
                        dominant_season, popularity_magnitude,
                        estimated_price_eur, price_per_100ml_eur, price_min_eur,
                        price_max_eur, price_sample_count, price_confidence,
                        replace(replace(search_text, '''', ' '), '-', ' ') AS st
                    FROM gold.catalog_perfumes
                    {base_where}
                ),
                candidates AS (
                    SELECT * FROM base
                    {pref_where}
                ),
                scored AS (
                    SELECT *, ({sum_expr}) AS match_score
                    FROM candidates
                )
                """
                cte_params = [*filter_params, *prefix_params, *score_params, min_score]
                total = int(
                    cur.execute(
                        f"{fuzzy_cte} SELECT COUNT(*) FROM scored WHERE match_score >= ?;",
                        cte_params,
                    ).fetchone()[0]
                )
                rows = cur.execute(
                    f"""
                    {fuzzy_cte}
                    SELECT
                        perfume_id, slug, name, brand, year, gender, concentration_type,
                        is_oriental_house, olfactory_family, accord_names,
                        rating_score, rating_votes, longevity_score, sillage_score,
                        dominant_season, popularity_magnitude,
                        estimated_price_eur, price_per_100ml_eur, price_min_eur,
                        price_max_eur, price_sample_count, price_confidence
                    FROM scored
                    WHERE match_score >= ?
                    ORDER BY match_score DESC, {order_sql}
                    LIMIT ? OFFSET ?;
                    """,
                    [*cte_params, limit, offset],
                ).fetchall()
        finally:
            cur.close()

        return PaginatedPerfumesResponse(
            query=q,
            total=total,
            limit=limit,
            offset=offset,
            items=[self._row_to_summary(r) for r in rows],
        )

    def get_perfumes_by_ids(self, perfume_ids: list[str]) -> list[PerfumeSummary]:
        """Batch-fetch PerfumeSummary items preserving the exact caller ID ordering."""
        cleaned = [str(pid).strip() for pid in perfume_ids if str(pid).strip()]
        if not cleaned:
            return []
        placeholders = ", ".join("?" for _ in cleaned)
        cur = self._cursor()
        try:
            rows = cur.execute(
                f"""
                SELECT
                    perfume_id, slug, name, brand, year, gender, concentration_type,
                    is_oriental_house, olfactory_family, accord_names,
                    rating_score, rating_votes, longevity_score, sillage_score,
                    dominant_season, popularity_magnitude,
                    estimated_price_eur, price_per_100ml_eur, price_min_eur,
                    price_max_eur, price_sample_count, price_confidence
                FROM gold.catalog_perfumes
                WHERE perfume_id IN ({placeholders});
                """,
                cleaned,
            ).fetchall()
        finally:
            cur.close()

        by_id = {str(r[0]): self._row_to_summary(r) for r in rows}
        return [by_id[pid] for pid in cleaned if pid in by_id]

    def get_perfume_summary(self, perfume_id: str) -> PerfumeSummary | None:
        cur = self._cursor()
        try:
            row = cur.execute(
                """
                SELECT
                    perfume_id, slug, name, brand, year, gender, concentration_type,
                    is_oriental_house, olfactory_family, accord_names,
                    rating_score, rating_votes, longevity_score, sillage_score,
                    dominant_season, popularity_magnitude,
                    estimated_price_eur, price_per_100ml_eur, price_min_eur,
                    price_max_eur, price_sample_count, price_confidence
                FROM gold.catalog_perfumes
                WHERE perfume_id = ?
                LIMIT 1;
                """,
                [perfume_id],
            ).fetchone()
        finally:
            cur.close()
        return self._row_to_summary(row) if row else None

    def get_perfume_detail(self, perfume_id: str) -> PerfumeDetail | None:
        cur = self._cursor()
        try:
            row = cur.execute(
                """
                SELECT
                    perfume_id, slug, name, brand, collection, year, gender,
                    perfumers, description, source, is_oriental_house, olfactory_family,
                    accords_json, top_notes_json, middle_notes_json, base_notes_json, flat_notes_json,
                    has_tiered_notes, notes_voted,
                    rating_score, rating_votes, longevity_score, longevity_votes,
                    sillage_score, sillage_votes, price_value_score, price_value_votes,
                    popularity_magnitude,
                    season_winter_pct, season_spring_pct, season_summer_pct, season_autumn_pct,
                    dominant_season, day_pct, night_pct, dominant_daypart, season_votes,
                    concentration_type,
                    estimated_price_eur, price_per_100ml_eur, price_min_eur,
                    price_max_eur, price_sample_count, price_confidence,
                    brand_normalized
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

        accords_dict = _parse_json_dict(row[12])
        accords = [
            AccordItem(name=k, strength=round(max(0.0, min(100.0, v)), 2))
            for k, v in sorted(accords_dict.items(), key=lambda x: -x[1])
        ]

        pyramid = OlfactoryPyramid(
            has_tiered_notes=bool(row[17]),
            notes_voted=bool(row[18]),
            top=_build_note_items(_parse_json_dict(row[13]), self._notes_meta_by_slug),
            middle=_build_note_items(_parse_json_dict(row[14]), self._notes_meta_by_slug),
            base=_build_note_items(_parse_json_dict(row[15]), self._notes_meta_by_slug),
            flat=_build_note_items(_parse_json_dict(row[16]), self._notes_meta_by_slug),
        )

        community = CommunityMetrics(
            rating_score=_clean_float(row[19]),
            rating_votes=_clean_int(row[20]),
            longevity_score=_clean_float(row[21]),
            longevity_votes=_clean_int(row[22]),
            sillage_score=_clean_float(row[23]),
            sillage_votes=_clean_int(row[24]),
            price_value_score=_clean_float(row[25]),
            price_value_votes=_clean_int(row[26]),
            popularity_magnitude=_clean_int(row[27]),
        )

        seasonality = SeasonProfile(
            winter_pct=_clean_pct(row[28]),
            spring_pct=_clean_pct(row[29]),
            summer_pct=_clean_pct(row[30]),
            autumn_pct=_clean_pct(row[31]),
            dominant_season=str(row[32]) if row[32] is not None else None,
            day_pct=_clean_pct(row[33]),
            night_pct=_clean_pct(row[34]),
            dominant_daypart=str(row[35]) if row[35] is not None else None,
            season_votes=_clean_int(row[36]),
        )

        pricing = _build_price_estimate(row[38], row[39], row[40], row[41], row[42], row[43])
        brand_norm = str(row[44] or "").strip().lower() if len(row) > 44 else ""
        house_meta = self._houses_meta_by_brand.get(brand_norm)

        # Resolve distinct PubChem reference molecules for this perfume's pyramid (base -> middle -> top -> flat)
        seen_cids: set[str] = set()
        note_molecules: list[NoteMoleculeItem] = []
        for tier_notes in (pyramid.base, pyramid.middle, pyramid.top, pyramid.flat):
            for n in tier_notes:
                cid = n.canonical_id
                if cid and cid not in seen_cids and cid in self._note_molecules_by_id:
                    seen_cids.add(cid)
                    note_molecules.append(self._note_molecules_by_id[cid])
                if len(note_molecules) >= 8:
                    break
            if len(note_molecules) >= 8:
                break

        year_val = row[5]
        return PerfumeDetail(
            perfume_id=str(row[0]),
            slug=str(row[1] or ""),
            name=str(row[2] or ""),
            brand=str(row[3] or ""),
            collection=str(row[4]) if row[4] is not None else None,
            year=int(year_val) if year_val is not None and not (isinstance(year_val, float) and math.isnan(year_val)) else None,
            gender=str(row[6] or "unisex"),
            concentration_type=str(row[37] or "unknown"),
            perfumers=str(row[7] or ""),
            description=str(row[8] or ""),
            source=str(row[9] or "kaggle_fragrantica"),
            is_oriental_house=bool(row[10]),
            olfactory_family=str(row[11]),
            accords=accords,
            pyramid=pyramid,
            community=community,
            seasonality=seasonality,
            pricing=pricing,
            house_metadata=house_meta,
            note_molecules=note_molecules,
        )

    def get_family_distribution(self) -> list[FamilyDistributionItem]:
        cur = self._cursor()
        try:
            rows = cur.execute(
                """
                SELECT
                    olfactory_family,
                    COUNT(*) AS perfume_count,
                    SUM(CASE WHEN is_oriental_house THEN 1 ELSE 0 END) AS oriental_count,
                    ROUND(AVG(CASE WHEN longevity_votes >= 10 THEN longevity_score END), 3) AS avg_longevity,
                    ROUND(AVG(CASE WHEN sillage_votes >= 10 THEN sillage_score END), 3) AS avg_sillage
                FROM gold.catalog_perfumes
                GROUP BY olfactory_family
                ORDER BY perfume_count DESC;
                """
            ).fetchall()
        finally:
            cur.close()
        return [
            FamilyDistributionItem(
                olfactory_family=str(r[0]),
                perfume_count=int(r[1]),
                oriental_count=int(r[2]),
                avg_longevity=_clean_float(r[3]),
                avg_sillage=_clean_float(r[4]),
            )
            for r in rows
        ]

    def get_oriental_houses(
        self,
        q: str | None = None,
        limit: int = 30,
    ) -> list[OrientalHouseSummary]:
        clauses: list[str] = []
        params: list[Any] = []
        if q:
            for tok in _normalize_query(q):
                clauses.append("brand_normalized LIKE ?")
                params.append(f"%{tok}%")
        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

        cur = self._cursor()
        try:
            rows = cur.execute(
                f"""
                SELECT
                    brand, brand_normalized, perfume_count,
                    avg_rating, avg_longevity, avg_sillage, total_popularity
                FROM gold.v_oriental_houses_summary
                {where_sql}
                ORDER BY perfume_count DESC
                LIMIT ?;
                """,
                [*params, limit],
            ).fetchall()
        finally:
            cur.close()
        return [
            OrientalHouseSummary(
                brand=str(r[0]),
                brand_normalized=str(r[1]),
                perfume_count=int(r[2]),
                avg_rating=_clean_float(r[3]),
                avg_longevity=_clean_float(r[4]),
                avg_sillage=_clean_float(r[5]),
                total_popularity=_clean_int(r[6]),
            )
            for r in rows
        ]

    def get_notes_catalog(
        self,
        q: str | None = None,
        primary_tier: str | None = None,
        limit: int = 50,
    ) -> list[NoteCatalogItem]:
        clauses: list[str] = []
        params: list[Any] = []
        if q:
            for tok in _normalize_query(q):
                clauses.append("(lower(note_name) LIKE ? OR note_slug LIKE ?)")
                params.extend([f"%{tok}%", f"%{tok}%"])
        if primary_tier:
            clauses.append("primary_tier = ?")
            params.append(primary_tier.lower())
        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

        cur = self._cursor()
        try:
            rows = cur.execute(
                f"""
                SELECT
                    note_name, note_slug, perfume_count,
                    top_count, middle_count, base_count,
                    primary_tier, asset_path,
                    canonical_id, label_fr, facet_fr, olfactory_family, orb_color_hex,
                    material_origin, material_family, scent_description
                FROM gold.notes_catalog
                {where_sql}
                ORDER BY perfume_count DESC
                LIMIT ?;
                """,
                [*params, limit],
            ).fetchall()
        finally:
            cur.close()
        return [
            NoteCatalogItem(
                note_name=str(r[0]),
                note_slug=str(r[1]),
                perfume_count=int(r[2]),
                top_count=int(r[3]),
                middle_count=int(r[4]),
                base_count=int(r[5]),
                primary_tier=str(r[6]),
                asset_path=str(r[7]),
                canonical_id=str(r[8]) if len(r) > 8 and r[8] else None,
                label_fr=str(r[9]) if len(r) > 9 and r[9] else None,
                facet_fr=str(r[10]) if len(r) > 10 and r[10] else None,
                olfactory_family=str(r[11]) if len(r) > 11 and r[11] else None,
                orb_color_hex=str(r[12]) if len(r) > 12 and r[12] else None,
                material_origin=str(r[13]) if len(r) > 13 and r[13] else None,
                material_family=str(r[14]) if len(r) > 14 and r[14] else None,
                scent_description=str(r[15]) if len(r) > 15 and r[15] else None,
            )
            for r in rows
        ]

    def get_note_molecules(
        self,
        q: str | None = None,
        default_tier: str | None = None,
        limit: int = 60,
    ) -> list[NoteMoleculeItem]:
        items = list(self._note_molecules_by_id.values())
        if default_tier:
            tier_l = default_tier.lower()
            items = [m for m in items if m.default_tier.lower() == tier_l]
        if q:
            tokens = _normalize_query(q, expand_abbreviations=False)
            filtered: list[NoteMoleculeItem] = []
            for m in items:
                hay = f"{m.canonical_id} {m.label_fr} {m.molecule_name} {m.molecular_formula or ''}".lower()
                if all(tok in hay for tok in tokens):
                    filtered.append(m)
            items = filtered
        return items[:limit]

    def get_houses_metadata(
        self,
        q: str | None = None,
        country: str | None = None,
        limit: int = 50,
    ) -> list[HouseMetadata]:
        items = list(self._houses_meta_by_brand.values())
        if country:
            c_l = country.strip().lower()
            items = [h for h in items if h.country and c_l in h.country.lower()]
        if q:
            tokens = _normalize_query(q, expand_abbreviations=True)
            filtered: list[HouseMetadata] = []
            for h in items:
                hay = f"{h.house_name} {h.brand_normalized} {h.country or ''} {h.house_type or ''}".lower()
                if all(tok in hay for tok in tokens):
                    filtered.append(h)
            items = filtered
        items.sort(key=lambda h: (-h.scento_perfume_count, h.house_name))
        return items[:limit]
