"""Async HTTP client for delegating dupe discovery to `ml-service`."""

from __future__ import annotations

import logging
from typing import Any

import httpx

logger = logging.getLogger("mirat_oud.catalog_api.ml_client")


class MLServiceError(Exception):
    """Raised when ml-service is unreachable or returns an unexpected status."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class MLServiceClient:
    """Async httpx wrapper communicating with internal `ml-service`."""

    def __init__(self, base_url: str, timeout_seconds: float = 10.0) -> None:
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout_seconds
        self._client: httpx.AsyncClient | None = None

    async def start(self) -> None:
        self._client = httpx.AsyncClient(
            base_url=self._base_url,
            timeout=httpx.Timeout(self._timeout),
        )

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    async def fetch_dupes(
        self,
        perfume_id: str,
        limit: int = 10,
        min_similarity: float = 0.0,
        olfactory_family: str | None = None,
        concentration_type: str | None = None,
        max_price_eur: float | None = None,
    ) -> dict[str, Any]:
        if self._client is None:
            raise MLServiceError(503, "ML service client is not initialized.")

        params: dict[str, Any] = {"limit": limit, "min_similarity": min_similarity}
        if olfactory_family:
            params["olfactory_family"] = olfactory_family
        if concentration_type:
            params["concentration_type"] = concentration_type
        if max_price_eur is not None:
            params["max_price_eur"] = max_price_eur

        try:
            resp = await self._client.get(f"/api/v1/dupes/{perfume_id}", params=params)
        except httpx.HTTPError as exc:
            logger.error("Failed reaching ml-service for perfume %s: %s", perfume_id, exc)
            raise MLServiceError(503, "ML inference service is temporarily unavailable.") from exc

        if resp.status_code == 404:
            raise MLServiceError(404, f"Perfume '{perfume_id}' not found in similarity index.")
        if resp.status_code >= 400:
            raise MLServiceError(
                502,
                f"ML inference service returned HTTP {resp.status_code}.",
            )
        return resp.json()
