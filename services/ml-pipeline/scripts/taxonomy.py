"""Brick 3: Canonical olfactory notes taxonomy resolver for Mir'at Oud.

Maps fragmented raw note names (e.g. 'Madagascar Vanilla', 'Bourbon Vanilla', 'Vanille')
to canonical olfactory concepts (`canonical_id`) with French UI labels, facets,
volatility scores, standardized olfactory families, Liquid Glass orb colors,
and studio cutout `.webp` asset paths.
"""

from __future__ import annotations

import json
import re
import unicodedata
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

from config import NOTES_TAXONOMY_PATH

_WHITESPACE_RE = re.compile(r"\s+")
_SLUG_RE = re.compile(r"[^a-z0-9]+")


def _normalize_key(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", str(value or "").strip())
    ascii_like = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return _WHITESPACE_RE.sub(" ", ascii_like).strip().lower()


def _slug_id(value: str) -> str:
    return _SLUG_RE.sub("_", _normalize_key(value)).strip("_")


@dataclass(frozen=True)
class CanonicalNote:
    """Resolved canonical olfactory note with ML + French Liquid Glass metadata."""

    canonical_id: str
    label_fr: str
    facet_fr: str
    default_tier: str
    volatility_score: float
    olfactory_family: str
    orb_color_hex: str
    asset_path: str | None
    is_mapped: bool = True

    def to_dict(self) -> dict[str, Any]:
        return {
            "canonical_id": self.canonical_id,
            "label_fr": self.label_fr,
            "facet_fr": self.facet_fr,
            "default_tier": self.default_tier,
            "volatility_score": self.volatility_score,
            "olfactory_family": self.olfactory_family,
            "orb_color_hex": self.orb_color_hex,
            "asset_path": self.asset_path,
            "is_mapped": self.is_mapped,
        }


class NoteTaxonomy:
    """Fast, deterministic resolver from raw note strings to canonical concepts."""

    def __init__(self, taxonomy_path: Path = NOTES_TAXONOMY_PATH) -> None:
        self.taxonomy_path = taxonomy_path
        payload = json.loads(taxonomy_path.read_text(encoding="utf-8"))
        self.schema_version: str = str(payload.get("schema_version", "1.0"))
        self.family_orb_colors: dict[str, str] = dict(payload.get("family_orb_colors") or {})
        self._default_orb_color = self.family_orb_colors.get("woody_spicy", "#F59E0B")

        self.by_id: dict[str, CanonicalNote] = {}
        self._alias_map: dict[str, CanonicalNote] = {}
        self._pattern_rules: list[tuple[CanonicalNote, tuple[str, ...], tuple[str, ...]]] = []

        for item in payload.get("notes") or []:
            entry = CanonicalNote(
                canonical_id=str(item["canonical_id"]),
                label_fr=str(item["label_fr"]),
                facet_fr=str(item["facet_fr"]),
                default_tier=str(item["default_tier"]),
                volatility_score=float(item["volatility_score"]),
                olfactory_family=str(item["olfactory_family"]),
                orb_color_hex=str(item["orb_color_hex"]),
                asset_path=item.get("asset_path"),
                is_mapped=True,
            )
            self.by_id[entry.canonical_id] = entry
            # Register canonical_id itself and all explicit aliases
            self._alias_map[_normalize_key(entry.canonical_id.replace("_", " "))] = entry
            for alias in item.get("aliases") or []:
                norm_alias = _normalize_key(alias)
                if norm_alias and norm_alias not in self._alias_map:
                    self._alias_map[norm_alias] = entry

            substrings = tuple(
                _normalize_key(p) for p in (item.get("substring_patterns") or []) if _normalize_key(p)
            )
            excludes = tuple(
                _normalize_key(p) for p in (item.get("exclude_patterns") or []) if _normalize_key(p)
            )
            if substrings:
                self._pattern_rules.append((entry, substrings, excludes))

        self._resolve_cached = lru_cache(maxsize=16384)(self._resolve_uncached)

    def _resolve_uncached(self, raw_note: str) -> CanonicalNote:
        norm = _normalize_key(raw_note)
        if not norm:
            return CanonicalNote(
                canonical_id="unknown",
                label_fr="Note Inconnue",
                facet_fr="Note olfactive",
                default_tier="middle",
                volatility_score=0.50,
                olfactory_family="woody_spicy",
                orb_color_hex=self._default_orb_color,
                asset_path=None,
                is_mapped=False,
            )

        # Pass 1: exact alias lookup (prevents e.g. 'tuberose' or 'rosewood' matching 'rose')
        exact = self._alias_map.get(norm)
        if exact is not None:
            return exact

        # Pass 2: ordered substring rules with explicit exclude guards
        for entry, substrings, excludes in self._pattern_rules:
            if any(exc in norm for exc in excludes):
                continue
            if any(pat in norm for pat in substrings):
                return entry

        # Pass 3: clean unmapped fallback (preserves distinct rare notes without loss)
        fallback_id = _slug_id(raw_note) or "other_note"
        return CanonicalNote(
            canonical_id=fallback_id,
            label_fr=str(raw_note).strip(),
            facet_fr="Note singulière",
            default_tier="middle",
            volatility_score=0.50,
            olfactory_family="woody_spicy",
            orb_color_hex=self._default_orb_color,
            asset_path=None,
            is_mapped=False,
        )

    def resolve(self, raw_note: str) -> CanonicalNote:
        """Resolve a raw note name to its CanonicalNote metadata."""
        return self._resolve_cached(str(raw_note or "").strip())

    def canonicalize_dict(self, raw_notes: dict[str, float]) -> dict[str, float]:
        """Collapse raw {note_name: weight} into {canonical_id: max_weight}."""
        if not raw_notes:
            return {}
        out: dict[str, float] = {}
        for raw_name, weight in raw_notes.items():
            resolved = self.resolve(raw_name)
            cid = resolved.canonical_id
            w = float(weight) if weight is not None else 0.0
            if cid not in out or w > out[cid]:
                out[cid] = w
        return out

    def canonicalize_list(self, raw_notes: list[str]) -> list[str]:
        """Collapse a list of raw note names into unique canonical_ids preserving order."""
        seen: dict[str, None] = {}
        for raw_name in raw_notes:
            cid = self.resolve(raw_name).canonical_id
            if cid not in seen:
                seen[cid] = None
        return list(seen.keys())


@lru_cache(maxsize=4)
def load_taxonomy(taxonomy_path: str | Path = NOTES_TAXONOMY_PATH) -> NoteTaxonomy:
    """Load and cache the canonical NoteTaxonomy singleton."""
    return NoteTaxonomy(Path(taxonomy_path))
