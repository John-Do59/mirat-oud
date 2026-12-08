import logging
import os
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("mirat_oud.ml_service")


class MLHealthResponse(BaseModel):
    status: str
    service: str
    version: str
    artifacts_dir: str
    artifacts_ready: bool
    timestamp: datetime


def create_app() -> FastAPI:
    app = FastAPI(
        title="Mir'at Oud — ML Inference Service",
        description="Oriental dupe similarity engine and CatBoost + SHAP performance predictor.",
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

    @app.get("/health", response_model=MLHealthResponse, tags=["Health"])
    async def health_check() -> MLHealthResponse:
        artifacts_dir = Path(os.getenv("MODEL_ARTIFACTS_DIR", "/artifacts"))
        has_artifacts = artifacts_dir.exists() and any(
            p.suffix in {".cbm", ".joblib", ".npz"} for p in artifacts_dir.iterdir()
        )
        return MLHealthResponse(
            status="ok",
            service="ml-service",
            version="0.1.0",
            artifacts_dir=str(artifacts_dir),
            artifacts_ready=has_artifacts,
            timestamp=datetime.now(timezone.utc),
        )

    return app


app = create_app()
