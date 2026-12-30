"""Prometheus instrumentation for Mir'at Oud — Catalog API."""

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


class CatalogMetrics:
    """Isolated Prometheus registry and metrics for the Catalog API."""

    def __init__(self, service_name: str = "catalog-api") -> None:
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
            "Readiness state of service dependencies (1=ready, 0=unavailable)",
            labelnames=("service", "component"),
            registry=self.registry,
        )
        self.catalog_perfumes_total = Gauge(
            "mirat_catalog_perfumes_total",
            "Total number of perfumes indexed in DuckDB Gold catalog",
            labelnames=("service",),
            registry=self.registry,
        )
        self.trending_events_total = Counter(
            "mirat_trending_events_total",
            "Anonymous weekly trending signal increments and fetches (RGPD zero-PII)",
            labelnames=("service", "event_type"),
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

    def set_catalog_count(self, count: int) -> None:
        self.catalog_perfumes_total.labels(service=self.service_name).set(float(count))

    def record_trending_event(self, event_type: str) -> None:
        self.trending_events_total.labels(
            service=self.service_name,
            event_type=event_type,
        ).inc()

    def render(self) -> tuple[bytes, str]:
        return generate_latest(self.registry), CONTENT_TYPE_LATEST


def _resolve_route_template(request: Request) -> str:
    route = request.scope.get("route")
    if route is not None and getattr(route, "path", None):
        return str(route.path)
    return request.url.path


class PrometheusMiddleware(BaseHTTPMiddleware):
    """Records low-cardinality HTTP request counts, latencies, and in-flight gauge."""

    def __init__(self, app, metrics: CatalogMetrics) -> None:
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
