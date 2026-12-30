"""Integration and unit tests for Mir'at Oud Catalog API (`services/catalog-api`)."""

from __future__ import annotations

import sys
import time
from pathlib import Path
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

SERVICE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = SERVICE_ROOT.parent.parent
GOLD_DUCKDB = REPO_ROOT / "services" / "ml-pipeline" / "data" / "gold" / "mirat_oud.duckdb"

if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from app.config import Settings  # noqa: E402
from app.dependencies import get_ml_client  # noqa: E402
from app.main import create_app  # noqa: E402


class FakeMLClient:
    """Deterministic stub for internal ml-service calls during catalog-api tests."""

    async def fetch_dupes(
        self,
        perfume_id: str,
        limit: int = 10,
        min_similarity: float = 0.0,
        olfactory_family: str | None = None,
        concentration_type: str | None = None,
        max_price_eur: float | None = None,
    ) -> dict[str, Any]:
        return {
            "reference_perfume_id": perfume_id,
            "total_candidates_scanned": 7741,
            "inference_ms": 0.4,
            "dupes": [
                {
                    "perfume_id": "64948",
                    "slug": "Lattafa-Perfumes/Bade-e-Al-Oud-Oud-for-Glory",
                    "name": "Bade'e Al Oud Oud for Glory",
                    "brand": "Lattafa Perfumes",
                    "year": 2020,
                    "gender": "unisex",
                    "concentration_type": concentration_type or "edp",
                    "olfactory_family": "woody_spicy",
                    "similarity_score": 0.968,
                    "shared_notes": ["Agarwood (Oud)", "Lavender", "Nutmeg", "Saffron"],
                    "shared_accords": ["oud", "fresh spicy", "warm spicy"],
                    "rating_score": 4.28,
                    "longevity_score": 3.78,
                    "sillage_score": 2.61,
                    "community_validated": True,
                    "community_up_votes": 1725,
                    "community_approval_ratio": 0.9069,
                }
            ][:limit],
        }


@pytest.fixture(scope="module")
def client() -> TestClient:
    if not GOLD_DUCKDB.exists():
        pytest.skip(f"Gold DuckDB warehouse not found at {GOLD_DUCKDB}")

    settings = Settings(
        duckdb_path=GOLD_DUCKDB,
        redis_url="redis://127.0.0.1:6399/0",  # intentionally offline to verify graceful fallback
        ml_service_url="http://ml-service:8002",
        supabase_url="https://test-project.supabase.co",
        supabase_jwt_secret="super-secret-test-signing-key-32bytes!",
    )
    app = create_app(settings=settings)
    app.dependency_overrides[get_ml_client] = lambda: FakeMLClient()

    with TestClient(app) as test_client:
        yield test_client


def test_health_reports_duckdb_ready_and_graceful_redis_degradation(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["service"] == "catalog-api"
    assert data["duckdb_ready"] is True
    assert data["catalog_count"] > 100_000


def test_search_perfumes_handles_tokens_accents_and_apostrophes(client: TestClient) -> None:
    # Accent-insensitive search for "althair" -> Parfums de Marly Althaïr
    resp = client.get("/api/v1/perfumes/search", params={"q": "althair", "limit": 5})
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] >= 1
    assert any("altha" in item["name"].lower() for item in body["items"])

    # Apostrophe-insensitive search for "angels share" -> By Kilian Angels' Share
    resp2 = client.get("/api/v1/perfumes/search", params={"q": "angels share", "limit": 5})
    assert resp2.status_code == 200
    assert any("share" in item["name"].lower() for item in resp2.json()["items"])


def test_search_perfumes_filters_by_oriental_house_and_family(client: TestClient) -> None:
    resp = client.get(
        "/api/v1/perfumes/search",
        params={
            "is_oriental_house": "true",
            "olfactory_family": "amber_oriental",
            "sort_by": "longevity",
            "limit": 10,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] > 100
    assert len(body["items"]) == 10
    for item in body["items"]:
        assert item["is_oriental_house"] is True
        assert item["olfactory_family"] == "amber_oriental"


def test_search_perfumes_filters_by_concentration_type(client: TestClient) -> None:
    resp = client.get(
        "/api/v1/perfumes/search",
        params={"concentration_type": "extrait", "limit": 5},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] > 100
    assert all(item["concentration_type"] == "extrait" for item in body["items"])


def test_search_rejects_invalid_year_range(client: TestClient) -> None:
    resp = client.get("/api/v1/perfumes/search", params={"min_year": 2024, "max_year": 2020})
    assert resp.status_code == 422


def test_get_perfume_detail_returns_pyramid_accords_and_no_copyrighted_images(
    client: TestClient,
) -> None:
    # Lattafa Khamrah (id=75805)
    resp = client.get("/api/v1/perfumes/75805")
    assert resp.status_code == 200
    data = resp.json()
    assert data["perfume_id"] == "75805"
    assert data["brand"] == "Lattafa Perfumes"
    assert data["name"] == "Khamrah"
    assert data["is_oriental_house"] is True
    assert len(data["accords"]) > 0
    assert len(data["pyramid"]["top"]) > 0
    assert data["pyramid"]["top"][0]["asset_path"].startswith("/ingredients/")
    assert "picture" not in data and "thumbnail" not in data


def test_get_perfume_detail_returns_404_for_unknown_id(client: TestClient) -> None:
    resp = client.get("/api/v1/perfumes/nonexistent-99999999")
    assert resp.status_code == 404


def test_get_perfume_dupes_orchestrates_with_ml_client(client: TestClient) -> None:
    # Initio Oud for Greatness (id=53641)
    resp = client.get("/api/v1/perfumes/53641/dupes", params={"limit": 5})
    assert resp.status_code == 200
    data = resp.json()
    assert data["reference"]["perfume_id"] == "53641"
    assert len(data["dupes"]) == 1
    assert data["dupes"][0]["brand"] == "Lattafa Perfumes"
    assert data["dupes"][0]["community_validated"] is True


def test_featured_and_family_distribution_endpoints(client: TestClient) -> None:
    fam_resp = client.get("/api/v1/perfumes/families")
    assert fam_resp.status_code == 200
    families = fam_resp.json()
    assert len(families) == 5

    feat_resp = client.get(
        "/api/v1/perfumes/featured",
        params={"oriental_only": "true", "limit": 6},
    )
    assert feat_resp.status_code == 200
    items = feat_resp.json()
    assert len(items) == 6
    assert all(item["is_oriental_house"] is True for item in items)


def test_taxonomy_oriental_houses_and_notes_endpoints(client: TestClient) -> None:
    houses_resp = client.get("/api/v1/houses/oriental", params={"q": "lattafa", "limit": 10})
    assert houses_resp.status_code == 200
    houses = houses_resp.json()
    assert len(houses) >= 1
    assert any("lattafa" in h["brand"].lower() for h in houses)

    notes_resp = client.get("/api/v1/notes", params={"q": "oud", "primary_tier": "base", "limit": 10})
    assert notes_resp.status_code == 200
    notes = notes_resp.json()
    assert len(notes) >= 1
    assert all(n["primary_tier"] == "base" for n in notes)


def test_supabase_auth_status_and_jwt_protection(client: TestClient) -> None:
    status_resp = client.get("/api/v1/auth/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["jwt_verification_configured"] is True
    assert status_resp.json()["jwks_enabled"] is True

    # 1. Missing token -> 401
    assert client.get("/api/v1/auth/me").status_code == 401

    # 2. Expired token -> 401
    secret = "super-secret-test-signing-key-32bytes!"
    expired_token = jwt.encode(
        {
            "sub": "11111111-2222-3333-4444-555555555555",
            "aud": "authenticated",
            "iss": "https://test-project.supabase.co/auth/v1",
            "exp": int(time.time()) - 60,
        },
        secret,
        algorithm="HS256",
    )
    assert client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {expired_token}"}
    ).status_code == 401

    # 3. Anonymous token -> 403
    anon_token = jwt.encode(
        {
            "sub": "11111111-2222-3333-4444-555555555555",
            "aud": "authenticated",
            "iss": "https://test-project.supabase.co/auth/v1",
            "exp": int(time.time()) + 300,
            "is_anonymous": True,
        },
        secret,
        algorithm="HS256",
    )
    assert client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {anon_token}"}
    ).status_code == 403

    # 4. Valid token -> 200, and user_metadata.role MUST NOT spoof app_role
    valid_token = jwt.encode(
        {
            "sub": "11111111-2222-3333-4444-555555555555",
            "email": "amaury@morylabs.ai",
            "role": "authenticated",
            "aud": "authenticated",
            "iss": "https://test-project.supabase.co/auth/v1",
            "exp": int(time.time()) + 300,
            "user_metadata": {"role": "superadmin"},
            "app_metadata": {"provider": "email"},
            "session_id": "sess-123",
        },
        secret,
        algorithm="HS256",
    )
    me_resp = client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {valid_token}"}
    )
    assert me_resp.status_code == 200
    me = me_resp.json()
    assert me["user_id"] == "11111111-2222-3333-4444-555555555555"
    assert me["email"] == "amaury@morylabs.ai"
    assert me["app_role"] is None


def test_supabase_asymmetric_es256_jwks_verification(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify asymmetric ES256 JWKS verification path (Supabase modern signing keys)."""
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_key = private_key.public_key()

    class _FakeSigningKey:
        key = public_key

    verifier = client.app.state.jwt_verifier
    monkeypatch.setattr(verifier._jwk_client, "get_signing_key_from_jwt", lambda _t: _FakeSigningKey())

    es256_token = jwt.encode(
        {
            "sub": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
            "email": "oud@mirat.ai",
            "role": "authenticated",
            "aud": "authenticated",
            "iss": "https://test-project.supabase.co/auth/v1",
            "exp": int(time.time()) + 300,
            "app_metadata": {"role": "curator"},
        },
        private_key,
        algorithm="ES256",
        headers={"kid": "test-es256-key"},
    )
    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {es256_token}"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["user_id"] == "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
    assert data["app_role"] == "curator"


def test_prometheus_metrics_endpoint_exposes_http_and_readiness(client: TestClient) -> None:
    """Verify /metrics returns Prometheus exposition text with HTTP & component metrics."""
    # Trigger a couple of endpoints first so counters/histograms are populated
    assert client.get("/health").status_code == 200
    assert client.get("/api/v1/perfumes/search", params={"q": "oud", "limit": 3}).status_code == 200

    resp = client.get("/metrics")
    assert resp.status_code == 200
    assert "text/plain" in resp.headers["content-type"]
    body = resp.text
    assert "mirat_http_requests_total" in body
    assert 'route="/api/v1/perfumes/search"' in body
    assert "mirat_http_request_duration_seconds_bucket" in body
    assert 'mirat_service_ready{component="duckdb",service="catalog-api"} 1.0' in body
    assert "mirat_catalog_perfumes_total" in body


def test_perfume_detail_seasonality_returns_percentages_0_to_100(client: TestClient) -> None:
    """Verify seasonality & day/night scores are exposed on 0..100 scale (matching ml-service)."""
    resp = client.get("/api/v1/perfumes/75805")  # Lattafa Khamrah
    assert resp.status_code == 200
    sea = resp.json()["seasonality"]
    assert sea["winter_pct"] is not None and sea["winter_pct"] > 30.0
    assert sea["autumn_pct"] is not None and sea["autumn_pct"] > 20.0
    assert sea["night_pct"] is not None and sea["night_pct"] > 50.0
    season_total = sea["winter_pct"] + sea["spring_pct"] + sea["summer_pct"] + sea["autumn_pct"]
    assert 98.0 <= season_total <= 102.0
    assert 99.0 <= (sea["day_pct"] + sea["night_pct"]) <= 101.0


def test_brick4_pubchem_molecules_and_scento_houses_endpoints(client: TestClient) -> None:
    """Verify Brick 4 (2026) PubChem + Pyrfume molecules & Scento houses metadata are exposed cleanly."""
    mol_resp = client.get("/api/v1/notes/molecules", params={"limit": 100})
    assert mol_resp.status_code == 200
    molecules = mol_resp.json()
    assert len(molecules) == 85
    assert any(m["canonical_id"] == "oud" and m["molecular_weight"] > 150 for m in molecules)

    base_mol_resp = client.get("/api/v1/notes/molecules", params={"default_tier": "base"})
    assert base_mol_resp.status_code == 200
    assert all(m["default_tier"] == "base" for m in base_mol_resp.json())

    houses_resp = client.get("/api/v1/houses/metadata", params={"limit": 100})
    assert houses_resp.status_code == 200
    houses = houses_resp.json()
    assert len(houses) >= 50
    assert any(h["country"] for h in houses)

    detail_resp = client.get("/api/v1/perfumes/75805")  # Lattafa Khamrah
    assert detail_resp.status_code == 200
    detail = detail_resp.json()
    assert isinstance(detail.get("note_molecules"), list)
    assert len(detail["note_molecules"]) >= 3
    assert detail["note_molecules"][0]["pubchem_cid"] > 0


def test_trending_perfumes_endpoint_tracks_views_and_falls_back_cleanly(client: TestClient) -> None:
    """Verify GET /api/v1/perfumes/trending ignores bots, tracks real views, and fills cleanly."""
    # Bot / crawler requests must NOT pollute weekly trending counters
    bot_headers = {"User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"}
    assert client.get("/api/v1/perfumes/9828", headers=bot_headers).status_code == 200
    assert client.get("/api/v1/perfumes/9828", headers={"X-Mirat-No-Track": "1"}).status_code == 200

    # Real browser views increment weekly counters anonymously
    human_headers = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"}
    assert client.get("/api/v1/perfumes/53641", headers=human_headers).status_code == 200
    assert client.get("/api/v1/perfumes/53641", headers=human_headers).status_code == 200
    assert client.get("/api/v1/perfumes/75805", headers=human_headers).status_code == 200

    resp = client.get("/api/v1/perfumes/trending", params={"limit": 4})
    assert resp.status_code == 200
    payload = resp.json()
    assert "-W" in payload["period"]
    assert payload["source"] in ("live_redis", "live_memory", "featured_fallback")
    items = payload["items"]
    assert len(items) == 4
    assert [i["rank"] for i in items] == [1, 2, 3, 4]
    returned_ids = [i["perfume_id"] for i in items]
    assert "53641" in returned_ids
    assert "75805" in returned_ids
    assert items[0]["weekly_views"] >= 1
    # Bot-only viewed perfume (9828) must not have live views recorded
    bot_entry = next((i for i in items if i["perfume_id"] == "9828"), None)
    assert bot_entry is None or bot_entry["weekly_views"] == 0
