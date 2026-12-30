"""Integration tests for Mir'at Oud ML Inference Service (`services/ml-service`)."""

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
TEST_JWT_SECRET = "super-secret-test-signing-key-32bytes!"
TEST_SUPABASE_URL = "https://test-project.supabase.co"

if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402


def _make_auth_headers(user_id: str = "11111111-2222-3333-4444-555555555555") -> dict[str, str]:
    token = jwt.encode(
        {
            "sub": user_id,
            "email": "studio@mirat-oud.test",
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


@pytest.fixture(scope="module")
def client() -> TestClient:
    if not (MODELS_DIR / "similarity" / "all_perfumes_matrix.npz").exists():
        pytest.skip("Trained ML artifacts not present locally.")

    settings = Settings(
        model_artifacts_dir=MODELS_DIR,
        duckdb_path=GOLD_DUCKDB,
        redis_url="redis://127.0.0.1:6399/1",  # offline -> tests graceful fallback
        supabase_url=TEST_SUPABASE_URL,
        supabase_jwt_secret=TEST_JWT_SECRET,
    )
    app = create_app(settings=settings)
    with TestClient(app) as test_client:
        yield test_client


def test_ml_health_reports_all_models_ready(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["service"] == "ml-service"
    assert data["similarity_ready"] is True
    assert data["reranker_ready"] is True
    assert data["performance_ready"] is True
    assert data["duckdb_ready"] is True
    assert data["oriental_candidates_count"] > 5_000


def test_get_dupes_returns_high_quality_oriental_alternatives_with_community_badges(
    client: TestClient,
) -> None:
    # Initio Oud for Greatness (id=53641) -> should surface Lattafa Oud for Glory in Top 5
    resp = client.get("/api/v1/dupes/53641", params={"limit": 5})
    assert resp.status_code == 200
    data = resp.json()
    assert data["reference_perfume_id"] == "53641"
    assert data["reranked"] is True
    assert len(data["dupes"]) == 5
    assert data["inference_ms"] < 50.0
    assert data["dupes"][0]["rerank_score"] is not None
    assert "oud for glory" in data["dupes"][0]["name"].lower()

    names = [d["name"].lower() for d in data["dupes"]]
    assert any("oud for glory" in name for name in names)

    glory = next(d for d in data["dupes"] if "oud for glory" in d["name"].lower())
    assert glory["similarity_score"] > 0.90
    assert glory["community_validated"] is True
    assert glory["community_up_votes"] > 1000
    assert "Agarwood (Oud)" in glory["shared_notes"]
    assert glory["auto_fidelity_tier"] == "very_close"
    assert isinstance(glory["extra_notes"], list)
    assert isinstance(glory["missing_notes"], list)
    pyr = glory["pyramid_comparison"]
    assert pyr is not None and pyr["has_tiered_comparison"] is True
    assert pyr["top"]["match_pct"] == 100
    assert "Saffron" in pyr["top"]["shared"]
    assert pyr["base"]["match_pct"] is not None and pyr["base"]["match_pct"] >= 60


def test_get_dupes_returns_404_for_unknown_perfume(client: TestClient) -> None:
    resp = client.get("/api/v1/dupes/does-not-exist-000")
    assert resp.status_code == 404


def test_predict_performance_by_existing_perfume_id_returns_shap_drivers(
    client: TestClient,
) -> None:
    # Lattafa Oud for Glory (id=64948)
    resp = client.get("/api/v1/predict/performance/64948", params={"top_shap_drivers": 6})
    assert resp.status_code == 200
    data = resp.json()
    assert data["perfume_id"] == "64948"
    assert data["brand"] == "Lattafa Perfumes"
    assert 3.0 <= data["longevity"]["score"] <= 5.0
    assert 2.0 <= data["sillage"]["score"] <= 4.0
    assert len(data["longevity"]["shap_drivers"]) == 6
    assert len(data["sillage"]["shap_drivers"]) == 6

    # Season percentages must sum cleanly to ~100%
    sea = data["seasonality"]
    total_sea = sea["winter_pct"] + sea["spring_pct"] + sea["summer_pct"] + sea["autumn_pct"]
    assert 99.5 <= total_sea <= 100.5
    assert sea["dominant_season"] in {"winter", "spring", "summer", "autumn"}
    assert sea["dominant_daypart"] in {"day", "night"}


def test_predict_performance_for_custom_olfactory_formula(client: TestClient) -> None:
    headers = _make_auth_headers()
    # Custom heavy Oud / Amber / Saffron oriental elixir vs light citrus cologne
    oud_resp = client.post(
        "/api/v1/predict/performance",
        headers=headers,
        json={
            "olfactory_family": "amber_oriental",
            "gender": "unisex",
            "concentration_type": "extrait",
            "is_oriental_house": True,
            "accords": {"oud": 100, "amber": 90, "warm spicy": 80, "sweet": 70},
            "top_notes": {"Saffron": 90, "Nutmeg": 60},
            "middle_notes": {"Rose": 75, "Patchouli": 70},
            "base_notes": {"Agarwood (Oud)": 100, "Amber": 90, "Vanilla": 80},
            "top_shap_drivers": 5,
        },
    )
    assert oud_resp.status_code == 200
    oud_data = oud_resp.json()

    citrus_resp = client.post(
        "/api/v1/predict/performance",
        headers=headers,
        json={
            "olfactory_family": "fresh_citrus",
            "gender": "unisex",
            "concentration_type": "mist",
            "is_oriental_house": False,
            "accords": {"citrus": 100, "fresh": 90, "aquatic": 75},
            "top_notes": {"Lemon": 100, "Bergamot": 90},
            "middle_notes": {"Neroli": 60},
            "base_notes": {"White Musk": 50},
            "top_shap_drivers": 5,
        },
    )
    assert citrus_resp.status_code == 200
    citrus_data = citrus_resp.json()

    # Domain sanity check: heavy Oriental Oud/Amber must outperform light Citrus Cologne
    assert oud_data["longevity"]["score"] > citrus_data["longevity"]["score"]
    assert oud_data["sillage"]["score"] > citrus_data["sillage"]["score"]
    assert oud_data["seasonality"]["winter_pct"] > citrus_data["seasonality"]["winter_pct"]
    assert citrus_data["seasonality"]["summer_pct"] > oud_data["seasonality"]["summer_pct"]


def test_get_dupes_supports_concentration_filter(client: TestClient) -> None:
    # Creed Aventus (id=9828) filtered to Eau de Parfum oriental alternatives
    resp = client.get("/api/v1/dupes/9828", params={"limit": 5, "concentration_type": "edp"})
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["dupes"]) >= 1
    assert all(d["concentration_type"] == "edp" for d in data["dupes"])


def test_predict_performance_requires_valid_supabase_jwt(client: TestClient) -> None:
    payload = {
        "olfactory_family": "amber_oriental",
        "accords": {"oud": 100, "amber": 80},
    }
    no_auth = client.post("/api/v1/predict/performance", json=payload)
    assert no_auth.status_code == 401

    bad_auth = client.post(
        "/api/v1/predict/performance",
        headers={"Authorization": "Bearer invalid.jwt.token"},
        json=payload,
    )
    assert bad_auth.status_code == 401


def test_predict_performance_rejects_empty_payload(client: TestClient) -> None:
    resp = client.post("/api/v1/predict/performance", headers=_make_auth_headers(), json={})
    assert resp.status_code == 422


def test_prometheus_metrics_endpoint_tracks_ml_inference_and_drift_histograms(client: TestClient) -> None:
    """Verify /metrics exposes ML inference latency, readiness gauges, and live score distributions."""
    assert client.get("/health").status_code == 200
    assert client.get("/api/v1/dupes/9828", params={"limit": 3}).status_code == 200
    assert client.get("/api/v1/predict/performance/9828").status_code == 200

    resp = client.get("/metrics")
    assert resp.status_code == 200
    assert "text/plain" in resp.headers["content-type"]
    body = resp.text
    assert "mirat_http_requests_total" in body
    assert "mirat_ml_inference_duration_seconds_bucket" in body
    assert "mirat_ml_predictions_total" in body
    assert "mirat_ml_dupe_top1_similarity_score_bucket" in body
    assert "mirat_ml_predicted_longevity_score_bucket" in body
    assert "mirat_ml_predicted_sillage_score_bucket" in body
    assert 'mirat_service_ready{component="reranker_v4",service="ml-service"} 1.0' in body
    assert 'mirat_service_ready{component="performance_catboost_v3",service="ml-service"} 1.0' in body
