"""Async Redis JSON cache helper with graceful degradation for ml-service."""

from __future__ import annotations

import json
import logging
from typing import Any

from redis.asyncio import Redis
from redis.exceptions import RedisError

logger = logging.getLogger("mirat_oud.ml_service.cache")


class RedisCache:
    """Thin async Redis cache that degrades cleanly to no-op when Redis is unreachable."""

    def __init__(self, redis_url: str, default_ttl: int = 600) -> None:
        self._redis_url = redis_url
        self._default_ttl = default_ttl
        self._client: Redis | None = None

    async def connect(self) -> None:
        try:
            self._client = Redis.from_url(
                self._redis_url,
                encoding="utf-8",
                decode_responses=True,
                socket_connect_timeout=1.5,
                socket_timeout=1.5,
            )
            await self._client.ping()
            logger.info("Connected to Redis cache (%s).", self._redis_url)
        except (RedisError, OSError) as exc:
            logger.warning("Redis unavailable at startup (%s); running without cache.", exc)
            self._client = None

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    async def is_healthy(self) -> bool:
        if self._client is None:
            return False
        try:
            return bool(await self._client.ping())
        except (RedisError, OSError):
            return False

    async def get_json(self, key: str) -> Any | None:
        if self._client is None:
            return None
        try:
            raw = await self._client.get(key)
            return json.loads(raw) if raw is not None else None
        except (RedisError, OSError, ValueError) as exc:
            logger.debug("Redis GET failed for %s: %s", key, exc)
            return None

    async def set_json(self, key: str, value: Any, ttl: int | None = None) -> None:
        if self._client is None:
            return
        try:
            payload = json.dumps(value, ensure_ascii=False)
            await self._client.setex(key, ttl or self._default_ttl, payload)
        except (RedisError, OSError, TypeError) as exc:
            logger.debug("Redis SETEX failed for %s: %s", key, exc)
