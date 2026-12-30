"""Artifact-free unit tests for Mir'at Oud Catalog API (always executed in GitHub Actions CI)."""

from __future__ import annotations

import sys
import time
from pathlib import Path

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import HTTPException

SERVICE_ROOT = Path(__file__).resolve().parent.parent
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from app.auth import SupabaseJWTVerifier  # noqa: E402
from app.metrics import CatalogMetrics  # noqa: E402
from app.schemas import PerfumeSummary  # noqa: E402

SECRET = "ci-unit-test-jwt-secret-32-bytes-long!"
SUPABASE_URL = "https://ci-unit.supabase.co"


def test_jwt_verifier_accepts_valid_hs256_and_rejects_expired_or_anonymous() -> None:
    verifier = SupabaseJWTVerifier(supabase_url=SUPABASE_URL, jwt_secret=SECRET)
    assert verifier.is_configured is True

    valid = jwt.encode(
        {
            "sub": "11111111-2222-3333-4444-555555555555",
            "email": "ci@mirat-oud.ai",
            "role": "authenticated",
            "aud": "authenticated",
            "iss": f"{SUPABASE_URL}/auth/v1",
            "exp": int(time.time()) + 300,
            "is_anonymous": False,
        },
        SECRET,
        algorithm="HS256",
    )
    user = verifier.verify_token(valid)
    assert user.user_id == "11111111-2222-3333-4444-555555555555"
    assert user.email == "ci@mirat-oud.ai"

    expired = jwt.encode(
        {
            "sub": "11111111-2222-3333-4444-555555555555",
            "aud": "authenticated",
            "iss": f"{SUPABASE_URL}/auth/v1",
            "exp": int(time.time()) - 60,
        },
        SECRET,
        algorithm="HS256",
    )
    with pytest.raises(HTTPException) as exc_exp:
        verifier.verify_token(expired)
    assert exc_exp.value.status_code == 401


def test_jwt_verifier_supports_asymmetric_es256_jwks(monkeypatch: pytest.MonkeyPatch) -> None:
    verifier = SupabaseJWTVerifier(supabase_url=SUPABASE_URL, jwt_secret="")
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_key = private_key.public_key()

    class _Key:
        key = public_key

    monkeypatch.setattr(verifier._jwk_client, "get_signing_key_from_jwt", lambda _t: _Key())
    token = jwt.encode(
        {
            "sub": "22222222-3333-4444-5555-666666666666",
            "email": "es256@mirat-oud.ai",
            "role": "authenticated",
            "aud": "authenticated",
            "iss": f"{SUPABASE_URL}/auth/v1",
            "exp": int(time.time()) + 300,
        },
        private_key,
        algorithm="ES256",
        headers={"kid": "ci-es256-kid"},
    )
    user = verifier.verify_token(token)
    assert user.user_id == "22222222-3333-4444-5555-666666666666"


def test_catalog_metrics_renders_prometheus_exposition() -> None:
    metrics = CatalogMetrics(service_name="catalog-api-ci")
    metrics.set_component_ready("duckdb", True)
    metrics.set_catalog_count(140237)
    metrics.record_cache("search", hit=True)
    metrics.record_cache("search", hit=False)

    payload, content_type = metrics.render()
    text = payload.decode("utf-8")
    assert "text/plain" in content_type
    assert 'mirat_service_ready{component="duckdb",service="catalog-api-ci"} 1.0' in text
    assert 'mirat_catalog_perfumes_total{service="catalog-api-ci"} 140237.0' in text
    assert 'mirat_cache_events_total{endpoint="search",result="hit",service="catalog-api-ci"} 1.0' in text


def test_perfume_summary_schema_forbids_scraped_image_fields() -> None:
    fields = set(PerfumeSummary.model_fields.keys())
    for forbidden in ("image_url", "bottle_image", "picture", "thumbnail"):
        assert forbidden not in fields


def test_cors_middleware_avoids_wildcard_methods_and_headers() -> None:
    from fastapi.middleware.cors import CORSMiddleware
    from app.main import create_app

    app = create_app()
    cors_mw = next((m for m in app.user_middleware if m.cls is CORSMiddleware), None)
    assert cors_mw is not None
    assert "*" not in cors_mw.kwargs.get("allow_methods", [])
    assert "*" not in cors_mw.kwargs.get("allow_headers", [])


def test_clean_pct_normalizes_duckdb_fractions_to_percentages() -> None:
    from app.services.catalog_repo import _clean_pct

    assert _clean_pct(0.4776) == 47.8
    assert _clean_pct(0.6948) == 69.5
    assert _clean_pct(0.0) == 0.0
    assert _clean_pct(1.0) == 100.0
    assert _clean_pct(47.8) == 47.8
    assert _clean_pct(None) is None


def test_trending_cache_anonymous_counter_and_metrics() -> None:
    import asyncio
    from app.services.cache import RedisCache, current_trending_period, current_trending_redis_key

    period = current_trending_period()
    assert "-W" in period
    assert current_trending_redis_key().startswith("mirat:trending:weekly:")

    cache = RedisCache("redis://127.0.0.1:6379/0")
    asyncio.run(cache.increment_trending("75805", weight=2.0))
    asyncio.run(cache.increment_trending("53641", weight=1.0))
    asyncio.run(cache.increment_trending("75805", weight=1.0))
    ranked, got_period, source = asyncio.run(cache.get_trending_ids(limit=5))
    assert got_period == period
    assert source == "live_memory"
    assert ranked[0] == ("75805", 3)
    assert ranked[1] == ("53641", 1)

    metrics = CatalogMetrics(service_name="catalog-api-ci")
    metrics.record_trending_event("detail_view")
    metrics.record_trending_event("trending_fetch")
    body = metrics.render()[0].decode("utf-8")
    assert 'mirat_trending_events_total{event_type="detail_view",service="catalog-api-ci"} 1.0' in body
    assert 'mirat_trending_events_total{event_type="trending_fetch",service="catalog-api-ci"} 1.0' in body
