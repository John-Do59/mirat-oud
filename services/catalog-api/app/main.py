import logging
import os
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("mirat_oud.catalog_api")


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    timestamp: datetime


def create_app() -> FastAPI:
    app = FastAPI(
        title="Mir'at Oud — Catalog API",
        description="Search, fragrance profiles, and orchestration service for Mir'at Oud (مِرْآة العُود).",
        version="0.1.0",
    )

    allowed_origins = [
        origin.strip()
        for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://localhost").split(",")
        if origin.strip()
    ]

    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", response_model=HealthResponse, tags=["Health"])
    async def health_check() -> HealthResponse:
        return HealthResponse(
            status="ok",
            service="catalog-api",
            version="0.1.0",
            timestamp=datetime.now(timezone.utc),
        )

    return app


app = create_app()
