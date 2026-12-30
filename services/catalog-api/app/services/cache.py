"""Async Redis JSON cache helper & anonymous weekly trending tracker with graceful degradation."""

from __future__ import annotations

from collections import Counter
from datetime import datetime, timezone
import json
import logging
from typing import Any

from redis.asyncio import Redis
from redis.exceptions import RedisError

logger = logging.getLogger("mirat_oud.catalog_api.cache")

TRENDING_TTL_SECONDS = 14 * 86400  # 14 days sliding expiration (RGPD zero-PII aggregate)
_MEMORY_TRENDING_MAX_KEYS = 1000


def current_trending_period(now: datetime | None = None) -> str:
    """Return ISO calendar week identifier (e.g. '2026-W53') in UTC."""
    dt = now or datetime.now(timezone.utc)
    iso_year, iso_week, _ = dt.isocalendar()
    return f"{iso_year}-W{iso_week:02d}"


def current_trending_redis_key(now: datetime | None = None) -> str:
    """Redis sorted-set key for anonymous weekly trending perfume counters."""
    return f"mirat:trending:weekly:{current_trending_period(now)}"


class RedisCache:
    """Thin async Redis cache that degrades cleanly to no-op / bounded memory when unreachable."""

    def __init__(self, redis_url: str, default_ttl: int = 300) -> None:
        self._redis_url = redis_url
        self._default_ttl = default_ttl
        self._client: Redis | None = None
        self._mem_trending_period: str = current_trending_period()
        self._mem_trending: Counter[str] = Counter()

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

    def _rotate_memory_trending_if_needed(self) -> str:
        period = current_trending_period()
        if period != self._mem_trending_period:
            self._mem_trending_period = period
            self._mem_trending.clear()
        return period

    async def increment_trending(self, perfume_id: str, weight: float = 1.0) -> None:
        """Record an anonymous weekly interest signal (zero IP, zero user_id, zero cookie)."""
        pid = str(perfume_id).strip()
        if not pid or weight <= 0:
            return

        if self._client is not None:
            key = current_trending_redis_key()
            try:
                async with self._client.pipeline(transaction=False) as pipe:
                    pipe.zincrby(key, float(weight), pid)
                    pipe.expire(key, TRENDING_TTL_SECONDS)
                    await pipe.execute()
                return
            except (RedisError, OSError) as exc:
                logger.debug("Redis ZINCRBY failed for %s: %s", pid, exc)

        # Bounded in-memory weekly fallback when Redis is unavailable (local dev / tests)
        self._rotate_memory_trending_if_needed()
        self._mem_trending[pid] += int(max(1, round(weight)))
        if len(self._mem_trending) > _MEMORY_TRENDING_MAX_KEYS:
            self._mem_trending = Counter(dict(self._mem_trending.most_common(_MEMORY_TRENDING_MAX_KEYS // 2)))

    async def get_trending_ids(self, limit: int = 8) -> tuple[list[tuple[str, int]], str, str]:
        """Return ([(perfume_id, weekly_score), ...], period, source)."""
        period = current_trending_period()
        safe_limit = max(1, min(50, int(limit)))

        if self._client is not None:
            key = current_trending_redis_key()
            try:
                rows = await self._client.zrevrange(key, 0, safe_limit - 1, withscores=True)
                if rows:
                    return (
                        [(str(pid), int(round(float(score)))) for pid, score in rows if float(score) > 0],
                        period,
                        "live_redis",
                    )
            except (RedisError, OSError) as exc:
                logger.debug("Redis ZREVRANGE failed for %s: %s", key, exc)

        self._rotate_memory_trending_if_needed()
        if self._mem_trending:
            top = self._mem_trending.most_common(safe_limit)
            return ([(pid, int(cnt)) for pid, cnt in top if cnt > 0], period, "live_memory")

        return ([], period, "featured_fallback")
