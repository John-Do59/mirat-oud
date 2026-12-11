# Mir'at Oud — Offline Medallion & ML Training Pipeline (profile: ml)

FROM ghcr.io/astral-sh/uv:0.7-python3.12-bookworm-slim AS builder

ENV UV_COMPILE_BYTECODE=0 \
    UV_LINK_MODE=copy

WORKDIR /build
COPY requirements.txt .

RUN uv venv /opt/venv \
    && uv pip install --python /opt/venv/bin/python --no-cache -r requirements.txt \
    && find /opt/venv -type d \( -name "tests" -o -name "test" -o -name "__pycache__" \) -prune -exec rm -rf {} + \
    && find /opt/venv -type f \( -name "*.pyc" -o -name "*.pyo" \) -delete

FROM python:3.12-slim-bookworm AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH"

WORKDIR /pipeline

RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/* /tmp/* \
    && groupadd --system --gid 10001 mlgroup \
    && useradd --system --uid 10001 --gid mlgroup --no-create-home mluser

COPY --from=builder /opt/venv /opt/venv
COPY --chown=mluser:mlgroup scripts ./scripts
COPY --chown=mluser:mlgroup data/custom_releases.json ./data/custom_releases.json
COPY --chown=mluser:mlgroup data/reference ./data/reference

RUN mkdir -p /pipeline/data/raw /pipeline/data/bronze /pipeline/data/silver /pipeline/data/gold /pipeline/models \
    && chown -R mluser:mlgroup /pipeline/data /pipeline/models

USER mluser

CMD ["python", "scripts/run_medallion.py"]
