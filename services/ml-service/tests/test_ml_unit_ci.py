"""Artifact-free unit tests for Mir'at Oud ML Service (always executed in GitHub Actions CI)."""

from __future__ import annotations

import sys
import time
from pathlib import Path

import jwt
import pytest
from fastapi import HTTPException

SERVICE_ROOT = Path(__file__).resolve().parent.parent
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from app.auth import SupabaseJWTVerifier  # noqa: E402
from app.metrics import MLServiceMetrics  # noqa: E402
from app.schemas import PerformancePredictRequest  # noqa: E402
from app.services.dupe_engine import (  # noqa: E402
    _compute_auto_fidelity_tier,
    _compute_tier_diff,
)
from app.services.reranker_features import (  # noqa: E402
    FULL_HYBRID_FEATURES,
    OLFACTORY_TEMPORAL_FEATURES,
    _jaccard_fast,
)

SECRET = "ci-ml-unit-test-jwt-secret-32-bytes!"
SUPABASE_URL = "https://ci-ml.supabase.co"


def test_ml_jwt_verifier_blocks_invalid_and_allows_authenticated_user() -> None:
    verifier = SupabaseJWTVerifier(supabase_url=SUPABASE_URL, jwt_secret=SECRET)
    token = jwt.encode(
        {
            "sub": "33333333-4444-5555-6666-777777777777",
            "email": "perfumer@mirat-oud.ai",
            "role": "authenticated",
            "aud": "authenticated",
            "iss": f"{SUPABASE_URL}/auth/v1",
            "exp": int(time.time()) + 300,
        },
        SECRET,
        algorithm="HS256",
    )
    user = verifier.verify_token(token)
    assert user.user_id == "33333333-4444-5555-6666-777777777777"

    with pytest.raises(HTTPException) as exc:
        verifier.verify_token("not.a.valid.jwt")
    assert exc.value.status_code == 401


def test_ml_metrics_tracks_inference_latency_and_output_drift_histograms() -> None:
    metrics = MLServiceMetrics(service_name="ml-service-ci")
    metrics.set_component_ready("reranker_v4", True)
    metrics.record_dupe_inference(
        duration_seconds=0.004,
        cached=False,
        status="ok",
        reranked=True,
        top1_score=0.89,
    )
    metrics.record_performance_inference(
        duration_seconds=0.012,
        cached=False,
        status="ok",
        longevity_score=4.15,
        sillage_score=2.95,
    )

    payload, content_type = metrics.render()
    text = payload.decode("utf-8")
    assert "text/plain" in content_type
    assert 'mirat_service_ready{component="reranker_v4",service="ml-service-ci"} 1.0' in text
    assert 'mirat_ml_predictions_total{cached="false",model="dupe_two_stage_v4",status="ok"} 1.0' in text
    assert "mirat_ml_dupe_top1_similarity_score_count 1.0" in text
    assert "mirat_ml_predicted_longevity_score_count 1.0" in text
    assert "mirat_ml_predicted_sillage_score_count 1.0" in text


def test_reranker_features_zero_leakage_feature_contract() -> None:
    assert len(OLFACTORY_TEMPORAL_FEATURES) == 22
    assert len(FULL_HYBRID_FEATURES) == 24
    # Zero community-vote leakage in feature contract
    for feat in FULL_HYBRID_FEATURES:
        assert "vote" not in feat
        assert "community" not in feat
        assert "approval" not in feat
    assert _jaccard_fast(frozenset({1, 2, 3}), frozenset({2, 3, 4})) == pytest.approx(0.5)
    assert _jaccard_fast(frozenset(), frozenset({1})) == 0.0


def test_performance_predict_request_validation() -> None:
    req = PerformancePredictRequest(
        olfactory_family="amber_oriental",
        concentration_type="extrait",
        accords={"oud": 100.0, "amber": 85.0},
        base_notes={"Agarwood (Oud)": 100.0},
    )
    assert req.concentration_type == "extrait"
    assert req.top_shap_drivers == 8


def test_pyramid_mirror_diff_and_auto_fidelity_tier() -> None:
    diff = _compute_tier_diff(
        ["Saffron", "Nutmeg", "Bergamot"],
        ["Saffron", "Nutmeg", "Cardamom"],
    )
    assert diff.match_pct == 50
    assert diff.shared == ["Saffron", "Nutmeg"]
    assert diff.extra == ["Cardamom"]
    assert diff.missing == ["Bergamot"]

    empty_diff = _compute_tier_diff([], [])
    assert empty_diff.match_pct is None

    assert _compute_auto_fidelity_tier(0.92, None, 80) == "very_close"
    assert _compute_auto_fidelity_tier(0.65, "exact_clone", 40) == "very_close"
    assert _compute_auto_fidelity_tier(0.62, None, 40) == "close_interpretation"
    assert _compute_auto_fidelity_tier(0.42, None, 20) == "creative_twist"
