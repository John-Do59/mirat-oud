"""Authenticated user session inspection endpoints (`/api/v1/auth`)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.auth import (
    AuthenticatedUser,
    SupabaseJWTVerifier,
    get_current_user,
    get_jwt_verifier,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Auth"])


class AuthStatusResponse(BaseModel):
    auth_provider: str = "supabase"
    jwt_verification_configured: bool
    jwks_enabled: bool


@router.get(
    "/status",
    response_model=AuthStatusResponse,
    summary="Check whether Supabase JWT verification is configured on the backend",
)
async def get_auth_status(
    verifier: SupabaseJWTVerifier = Depends(get_jwt_verifier),
) -> AuthStatusResponse:
    return AuthStatusResponse(
        jwt_verification_configured=verifier.is_configured,
        jwks_enabled=verifier.jwks_url is not None,
    )


@router.get(
    "/me",
    response_model=AuthenticatedUser,
    summary="Return the verified Supabase user claims from the Bearer JWT",
)
async def get_authenticated_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    return current_user
