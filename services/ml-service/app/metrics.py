"""Prometheus instrumentation for Mir'at Oud — ML Inference Service."""

from __future__ import annotations

import time
from typing import Callable

from fastapi import Request, Response
from prometheus_client import (
    CONTENT_TYPE_LATEST,
    CollectorRegistry,
    Counter,
    Gauge,
    Histogram,
    generate_latest,
)
from starlette.middleware.base import BaseHTTPMiddleware

HTTP_LATENCY_BUCKETS = (0.002, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0)
ML_INFERENCE_BUCKETS = (0.001, 0.002, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5)


class MLServiceMetrics:
    """Isolated Prometheus registry for HTTP, cache, inference latency, and live output distributions."""

    def __init__(self, service_name: str = "ml-service") -> None:
        self.service_name = service_name
        self.registry = CollectorRegistry()

        self.http_requests_total = Counter(
            "mirat_http_requests_total",
            "Total HTTP requests handled by the service",
            labelnames=("service", "method", "route", "status_code"),
            registry=self.registry,
        )
        self.http_request_duration_seconds = Histogram(
            "mirat_http_request_duration_seconds",
            "HTTP request latency in seconds",
            labelnames=("service", "method", "route"),
            buckets=HTTP_LATENCY_BUCKETS,
            registry=self.registry,
        )
        self.http_requests_in_progress = Gauge(
            "mirat_http_requests_in_progress",
            "Number of HTTP requests currently being processed",
            labelnames=("service",),
            registry=self.registry,
        )
        self.cache_events_total = Counter(
            "mirat_cache_events_total",
            "Redis cache hit/miss events by endpoint",
            labelnames=("service", "endpoint", "result"),
            registry=self.registry,
        )
        self.service_ready = Gauge(
            "mirat_service_ready",
            "Readiness state of ML models and dependencies (1=ready, 0=unavailable)",
            labelnames=("service", "component"),
            registry=self.registry,
        )
        self.ml_inference_duration_seconds = Histogram(
            "mirat_ml_inference_duration_seconds",
            "Model inference duration in seconds (excluding Redis cache hits)",
            labelnames=("model", "stage"),
            buckets=ML_INFERENCE_BUCKETS,
            registry=self.registry,
        )
        self.ml_predictions_total = Counter(
            "mirat_ml_predictions_total",
            "Total ML predictions served",
            labelnames=("model", "cached", "status"),
            registry=self.registry,
        )
        # Live prediction-distribution histograms for online Prediction Drift monitoring
        self.dupe_top1_similarity = Histogram(
            "mirat_ml_dupe_top1_similarity_score",
            "Distribution of top-1 dupe match similarity scores (0..1)",
            buckets=(0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0),
            registry=self.registry,
        )
        self.predicted_longevity = Histogram(
            "mirat_ml_predicted_longevity_score",
            "Distribution of predicted longevity scores (1..5 scale)",
            buckets=(1.5, 2.0, 2.5, 3.0, 3.25, 3.5, 3.75, 4.0, 4.5, 5.0),
            registry=self.registry,
        )
        self.predicted_sillage = Histogram(
            "mirat_ml_predicted_sillage_score",
            "Distribution of predicted sillage scores (1..4 scale)",
            buckets=(1.25, 1.5, 1.75, 2.0, 2.25, 2.5, 2.75, 3.0, 3.5, 4.0),
            registry=self.registry,
        )
        self.oriental_candidates_indexed = Gauge(
            "mirat_ml_oriental_candidates_total",
            "Number of Oriental dupe candidates loaded in the similarity index",
            registry=self.registry,
        )

    def record_cache(self, endpoint: str, hit: bool) -> None:
        self.cache_events_total.labels(
            service=self.service_name,
            endpoint=endpoint,
            result="hit" if hit else "miss",
        ).inc()

    def set_component_ready(self, component: str, ready: bool) -> None:
        self.service_ready.labels(service=self.service_name, component=component).set(1.0 if ready else 0.0)

    def record_dupe_inference(
        self,
        duration_seconds: float | None,
        cached: bool,
        status: str,
        reranked: bool = False,
        top1_score: float | None = None,
    ) -> None:
        model_label = "dupe_two_stage_v4" if reranked else "dupe_similarity_v3"
        self.ml_predictions_total.labels(
            model=model_label,
            cached="true" if cached else "false",
            status=status,
        ).inc()
        if duration_seconds is not None and not cached:
            self.ml_inference_duration_seconds.labels(
                model=model_label,
                stage="two_stage" if reranked else "stage1_only",
            ).observe(duration_seconds)
        if top1_score is not None:
            self.dupe_top1_similarity.observe(max(0.0, min(1.0, float(top1_score))))

    def record_performance_inference(
        self,
        duration_seconds: float | None,
        cached: bool,
        status: str,
        longevity_score: float | None = None,
        sillage_score: float | None = None,
    ) -> None:
        self.ml_predictions_total.labels(
            model="performance_catboost_v3",
            cached="true" if cached else "false",
            status=status,
        ).inc()
        if duration_seconds is not None and not cached:
            self.ml_inference_duration_seconds.labels(
                model="performance_catboost_v3",
                stage="catboost_shap",
            ).observe(duration_seconds)
        if longevity_score is not None:
            self.predicted_longevity.observe(float(longevity_score))
        if sillage_score is not None:
            self.predicted_sillage.observe(float(sillage_score))

    def render(self) -> tuple[bytes, str]:
        return generate_latest(self.registry), CONTENT_TYPE_LATEST


def _resolve_route_template(request: Request) -> str:
    route = request.scope.get("route")
    if route is not None and getattr(route, "path", None):
        return str(route.path)
    return request.url.path


class PrometheusMiddleware(BaseHTTPMiddleware):
    """Records low-cardinality HTTP request counts, latencies, and in-flight gauge."""

    def __init__(self, app, metrics: MLServiceMetrics) -> None:
        super().__init__(app)
        self.metrics = metrics

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        if request.url.path == "/metrics":
            return await call_next(request)

        svc = self.metrics.service_name
        method = request.method
        self.metrics.http_requests_in_progress.labels(service=svc).inc()
        start = time.perf_counter()
        status_code = "500"
        try:
            response = await call_next(request)
            status_code = str(response.status_code)
            return response
        finally:
            elapsed = time.perf_counter() - start
            route = _resolve_route_template(request)
            self.metrics.http_requests_in_progress.labels(service=svc).dec()
            self.metrics.http_request_duration_seconds.labels(
                service=svc, method=method, route=route
            ).observe(elapsed)
            self.metrics.http_requests_total.labels(
                service=svc, method=method, route=route, status_code=status_code
            ).inc()
