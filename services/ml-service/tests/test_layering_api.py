"""Unit & integration tests for the Oriental Layering Simulator (`services/ml-service`)."""

from __future__ import annotations

import sys
import time
from pathlib import Path

import jwt
import pytest
from fastapi.testclient import TestClient

SERVICE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = SERVICE_ROOT.parent.parent
MODELS_DIR = REPO_ROOT / "services" / "ml-pipeline" / "models"
GOLD_DUCKDB = REPO_ROOT / "services" / "ml-pipeline" / "data" / "gold" / "mirat_oud.duckdb"
TEST_JWT_SECRET = "super-secret-layering-test-key-32b!"
TEST_SUPABASE_URL = "https://test-project.supabase.co"

if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.services.layering_engine import OrientalLayeringEngine, _verdict_from_score  # noqa: E402


def _make_auth_headers() -> dict[str, str]:
    token = jwt.encode(
        {
            "sub": "11111111-2222-3333-4444-555555555555",
            "email": "layering@mirat-oud.test",
            "role": "authenticated",
            "aud": "authenticated",
            "iss": f"{TEST_SUPABASE_URL}/auth/v1",
            "exp": int(time.time()) + 3600,
            "is_anonymous": False,
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )
    return {"Authorization": f"Bearer {token}"}


def _build_synthetic_engine() -> OrientalLayeringEngine:
    engine = OrientalLayeringEngine(artifacts_dir=Path("/nonexistent"))
    engine._model_version = "layering_npmi_unit"
    engine._corpus_size = 1000
    engine._note_npmi = {
        "oud": {"oud": 1.0, "saffron": 0.42, "rose": 0.25, "vanilla": 0.18, "marine": -0.25},
        "saffron": {"saffron": 1.0, "oud": 0.42, "rose": 0.22, "vanilla": 0.10, "marine": -0.18},
        "rose": {"rose": 1.0, "oud": 0.25, "saffron": 0.22, "vanilla": 0.14, "marine": -0.05},
        "vanilla": {"vanilla": 1.0, "oud": 0.18, "saffron": 0.10, "rose": 0.14, "marine": -0.22},
        "marine": {"marine": 1.0, "oud": -0.25, "saffron": -0.18, "rose": -0.05, "vanilla": -0.22},
    }
    engine._accord_npmi = {
        "oud": {"oud": 1.0, "warm spicy": 0.30, "rose": 0.22, "aquatic": -0.25},
        "warm spicy": {"warm spicy": 1.0, "oud": 0.30, "rose": 0.15, "aquatic": -0.20},
        "rose": {"rose": 1.0, "oud": 0.22, "warm spicy": 0.15, "aquatic": -0.05},
        "aquatic": {"aquatic": 1.0, "oud": -0.25, "warm spicy": -0.20, "rose": -0.05},
    }
    engine._concept_meta = {
        "oud": {"label_fr": "Bois d'Oud", "facet_fr": "Résineux", "volatility_score": 0.15, "olfactory_family": "amber_oriental", "orb_color_hex": "#B45309"},
        "saffron": {"label_fr": "Safran", "facet_fr": "Épicé", "volatility_score": 0.65, "olfactory_family": "woody_spicy", "orb_color_hex": "#D97706"},
        "rose": {"label_fr": "Rose", "facet_fr": "Floral", "volatility_score": 0.55, "olfactory_family": "floral_powdery", "orb_color_hex": "#EC4899"},
        "vanilla": {"label_fr": "Vanille", "facet_fr": "Gourmand", "volatility_score": 0.22, "olfactory_family": "gourmand", "orb_color_hex": "#F59E0B"},
        "marine": {"label_fr": "Notes Marines", "facet_fr": "Aquatique", "volatility_score": 0.88, "olfactory_family": "fresh_citrus", "orb_color_hex": "#0EA5E9"},
    }
    return engine


def test_score_pair_rewards_oriental_synergy_and_detects_duplicates_ci_safe() -> None:
    """Artifact-free CI unit test for NPMI harmony, volatility swap, and duplicate detection."""
    engine = _build_synthetic_engine()

    # 1. Strong Oriental Base (Oud/Vanilla oil_attar) + Spicy Floral Top (Saffron/Rose EDP)
    good = engine.score_pair(
        base_notes=frozenset({"oud", "vanilla", "rose"}),
        top_notes=frozenset({"saffron", "rose"}),
        base_accords=frozenset({"oud", "warm spicy"}),
        top_accords=frozenset({"rose", "warm spicy"}),
        base_vol=0.25,
        top_vol=0.60,
        base_conc="oil_attar",
        top_conc="edp",
    )
    assert good["harmony_score"] >= 80.0
    assert good["should_swap"] is False
    assert "rose" in good["shared_notes"]
    assert _verdict_from_score(good["harmony_score"], good["jaccard"])[0] in {
        "Accord Royal",
        "Synergie Équilibrée",
    }

    # 2. Reversed order (light top placed as Base under heavy oil_attar) -> suggests swapping
    reversed_order = engine.score_pair(
        base_notes=frozenset({"saffron", "rose"}),
        top_notes=frozenset({"oud", "vanilla", "rose"}),
        base_accords=frozenset({"rose"}),
        top_accords=frozenset({"oud"}),
        base_vol=0.60,
        top_vol=0.25,
        base_conc="edt",
        top_conc="oil_attar",
    )
    assert reversed_order["should_swap"] is True

    # 3. Identical perfume -> flagged as Doublon Redondant
    dup = engine.score_pair(
        base_notes=frozenset({"oud", "vanilla"}),
        top_notes=frozenset({"oud", "vanilla"}),
        base_accords=frozenset({"oud"}),
        top_accords=frozenset({"oud"}),
        base_vol=0.20,
        top_vol=0.20,
        base_conc="edp",
        top_conc="edp",
        same_id=True,
    )
    assert dup["harmony_score"] <= 45.0
    assert _verdict_from_score(dup["harmony_score"], dup["jaccard"])[0] == "Doublon Redondant"


@pytest.fixture(scope="module")
def layering_client() -> TestClient:
    if not (MODELS_DIR / "layering_v1" / "affinity_matrix.json").exists() or not GOLD_DUCKDB.exists():
        pytest.skip("Trained layering_v1 / DuckDB artifacts not present locally.")

    settings = Settings(
        model_artifacts_dir=MODELS_DIR,
        duckdb_path=GOLD_DUCKDB,
        redis_url="redis://127.0.0.1:6399/1",
        supabase_url=TEST_SUPABASE_URL,
        supabase_jwt_secret=TEST_JWT_SECRET,
    )
    app = create_app(settings)
    with TestClient(app) as c:
        yield c


def test_layering_simulate_requires_jwt_and_returns_counterfactual_shap(layering_client: TestClient) -> None:
    # 1. Missing JWT -> 401
    unauth = layering_client.post(
        "/api/v1/layering/simulate",
        json={"base_perfume_id": "75805", "top_perfume_id": "9828", "base_ratio": 0.6},
    )
    assert unauth.status_code == 401

    # 2. Valid JWT -> 200 with full NPMI harmony + CatBoost/TreeSHAP prediction
    resp = layering_client.post(
        "/api/v1/layering/simulate",
        headers=_make_auth_headers(),
        json={"base_perfume_id": "75805", "top_perfume_id": "9828", "base_ratio": 0.6},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert 0.0 <= data["harmony_score"] <= 100.0
    assert data["model_version"] == "layering_npmi_v1"
    assert data["corpus_size"] >= 30_000
    assert len(data["ritual"]["steps_fr"]) == 3
    pred = data["combined_prediction"]
    assert 1.0 <= pred["longevity"]["score"] <= 5.0
    assert 1.0 <= pred["sillage"]["score"] <= 4.0
    assert len(pred["longevity"]["shap_drivers"]) >= 3


def test_layering_suggest_partners_returns_ranked_oriental_matches(layering_client: TestClient) -> None:
    resp = layering_client.get(
        "/api/v1/layering/suggest/9828",
        params={"limit": 4, "prefer_attar_or_extrait": "true"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["reference_perfume_id"] == "9828"
    assert data["total_candidates_scanned"] >= 5000
    assert len(data["partners"]) == 4
    scores = [p["harmony_score"] for p in data["partners"]]
    assert all(60.0 <= s <= 100.0 for s in scores)
