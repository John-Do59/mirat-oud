"""Supabase JWT authentication & FastAPI dependency injection for Catalog API.

Follows Supabase security best practices:
- Supports asymmetric JWKS verification (ES256 / RS256) via
  `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` (with built-in key caching).
- Supports optional legacy HS256 verification via `SUPABASE_JWT_SECRET`.
- Strictly validates signature, `exp`, `aud='authenticated'`, `iss`, and `sub`.
- Never trusts user-editable `user_metadata` for authorization decisions;
  reads application roles strictly from server-controlled `app_metadata`.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError, PyJWKClient
from pydantic import BaseModel, Field

logger = logging.getLogger("mirat_oud.catalog_api.auth")

_bearer_scheme = HTTPBearer(auto_error=False)
_ASYMMETRIC_ALGS = frozenset({"ES256", "RS256"})


class AuthenticatedUser(BaseModel):
    """Verified Supabase user claims extracted from a valid access token."""

    user_id: str = Field(..., description="Supabase auth.users UUID (`sub` claim)")
    email: str | None = None
    role: str = "authenticated"
    app_role: str | None = Field(
        default=None,
        description="Server-controlled role from `app_metadata.role` (never from `user_metadata`).",
    )
    session_id: str | None = None
    aal: str | None = None
    is_anonymous: bool = False


class SupabaseJWTVerifier:
    """Verifies Supabase access tokens via JWKS (ES256/RS256) or legacy HS256."""

    def __init__(
        self,
        supabase_url: str = "",
        jwt_secret: str = "",
        audience: str = "authenticated",
        jwks_cache_seconds: int = 300,
    ) -> None:
        self._supabase_url = supabase_url.strip().rstrip("/")
        self._jwt_secret = jwt_secret.strip()
        self._audience = audience
        self._issuer = f"{self._supabase_url}/auth/v1" if self._supabase_url else None
        self._jwks_url = (
            f"{self._supabase_url}/auth/v1/.well-known/jwks.json"
            if self._supabase_url
            else None
        )
        self._jwk_client: PyJWKClient | None = (
            PyJWKClient(self._jwks_url, cache_keys=True, lifespan=jwks_cache_seconds)
            if self._jwks_url
            else None
        )

    @property
    def is_configured(self) -> bool:
        return bool(self._jwk_client or self._jwt_secret)

    @property
    def jwks_url(self) -> str | None:
        return self._jwks_url

    def verify_token(self, token: str) -> AuthenticatedUser:
        """Synchronously verify a Supabase JWT and return structured claims."""
        if not self.is_configured:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Supabase authentication is not configured on this server.",
            )

        try:
            header = jwt.get_unverified_header(token)
        except InvalidTokenError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Malformed JWT header.",
                headers={"WWW-Authenticate": "Bearer"},
            ) from exc

        alg = str(header.get("alg") or "")
        decode_kwargs: dict[str, Any] = {
            "audience": self._audience,
            "options": {"require": ["exp", "sub"]},
        }
        if self._issuer:
            decode_kwargs["issuer"] = self._issuer

        try:
            if alg in _ASYMMETRIC_ALGS:
                if self._jwk_client is None:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Asymmetric JWKS verification is not configured.",
                        headers={"WWW-Authenticate": "Bearer"},
                    )
                signing_key = self._jwk_client.get_signing_key_from_jwt(token)
                claims = jwt.decode(
                    token,
                    signing_key.key,
                    algorithms=[alg],
                    **decode_kwargs,
                )
            elif alg == "HS256":
                if not self._jwt_secret:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Symmetric HS256 token rejected (configure JWKS asymmetric keys or SUPABASE_JWT_SECRET).",
                        headers={"WWW-Authenticate": "Bearer"},
                    )
                claims = jwt.decode(
                    token,
                    self._jwt_secret,
                    algorithms=["HS256"],
                    **decode_kwargs,
                )
            else:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail=f"Unsupported JWT signing algorithm: '{alg}'.",
                    headers={"WWW-Authenticate": "Bearer"},
                )
        except HTTPException:
            raise
        except InvalidTokenError as exc:
            logger.debug("Supabase JWT verification failed: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired Supabase access token.",
                headers={"WWW-Authenticate": "Bearer"},
            ) from exc
        except Exception as exc:
            logger.error("Unexpected JWKS/JWT verification error: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to reach Supabase JWKS endpoint for token verification.",
            ) from exc

        sub = str(claims.get("sub") or "").strip()
        if not sub:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token missing 'sub' subject claim.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        app_metadata = claims.get("app_metadata")
        app_role = (
            str(app_metadata["role"])
            if isinstance(app_metadata, dict) and app_metadata.get("role")
            else None
        )

        return AuthenticatedUser(
            user_id=sub,
            email=str(claims["email"]) if claims.get("email") else None,
            role=str(claims.get("role") or "authenticated"),
            app_role=app_role,
            session_id=str(claims["session_id"]) if claims.get("session_id") else None,
            aal=str(claims["aal"]) if claims.get("aal") else None,
            is_anonymous=bool(claims.get("is_anonymous", False)),
        )


def get_jwt_verifier(request: Request) -> SupabaseJWTVerifier:
    return request.app.state.jwt_verifier


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    verifier: SupabaseJWTVerifier = Depends(get_jwt_verifier),
) -> AuthenticatedUser:
    """Require a valid Supabase Bearer JWT (rejects anonymous & missing tokens)."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = await asyncio.to_thread(verifier.verify_token, credentials.credentials)
    if user.is_anonymous:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Anonymous sessions cannot access authenticated endpoints.",
        )
    return user


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    verifier: SupabaseJWTVerifier = Depends(get_jwt_verifier),
) -> AuthenticatedUser | None:
    """Optionally authenticate a request; returns None if no header is sent, 401 if invalid."""
    if credentials is None or not credentials.credentials:
        return None
    return await asyncio.to_thread(verifier.verify_token, credentials.credentials)
