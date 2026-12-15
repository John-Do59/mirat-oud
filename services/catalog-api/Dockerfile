# Mir'at Oud — Catalog API (Ultra-slim multi-stage image, non-root, DuckDB OLAP read-only)

FROM ghcr.io/astral-sh/uv:0.7-python3.12-bookworm-slim AS builder

ENV UV_COMPILE_BYTECODE=0 \
    UV_LINK_MODE=copy

WORKDIR /build
COPY requirements.txt .

RUN uv venv /opt/venv \
    && uv pip install --python /opt/venv/bin/python --no-cache -r requirements.txt \
    && find /opt/venv -type d \( -name "tests" -o -name "test" -o -name "testing" -o -name "docs" -o -name "examples" -o -name "__pycache__" \) -prune -exec rm -rf {} + \
    && find /opt/venv -type f \( -name "*.pyc" -o -name "*.pyo" -o -name "*.a" -o -name "*.h" \) -delete

FROM python:3.12-slim-bookworm AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH"

WORKDIR /app

RUN groupadd --system --gid 10001 appgroup \
    && useradd --system --uid 10001 --gid appgroup --no-create-home appuser \
    # Strip unused stdlib & system docs/pip from runtime image (~30 MB saved)
    && rm -rf /usr/local/lib/python3.12/ensurepip \
              /usr/local/lib/python3.12/idlelib \
              /usr/local/lib/python3.12/turtledemo \
              /usr/local/lib/python3.12/pydoc_data \
              /usr/local/lib/python3.12/site-packages/pip* \
              /usr/share/doc /usr/share/man /root/.cache /tmp/*

COPY --from=builder /opt/venv /opt/venv
COPY --chown=appuser:appgroup app ./app

USER appuser

EXPOSE 8001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8001/health', timeout=3)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001", "--no-access-log"]
