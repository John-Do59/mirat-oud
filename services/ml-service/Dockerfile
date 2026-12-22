# Mir'at Oud — ML Inference Service (Ultra-slim multi-stage: CatBoost + LightGBM Booster + CSR + DuckDB)
# Zero scikit-learn, zero shap, zero matplotlib/seaborn, zero baked model artifacts (~200+ MB saved).

FROM ghcr.io/astral-sh/uv:0.7-python3.12-bookworm-slim AS builder

ENV UV_COMPILE_BYTECODE=0 \
    UV_LINK_MODE=copy

WORKDIR /build
COPY requirements.txt .

RUN uv venv /opt/venv \
    && uv pip install --python /opt/venv/bin/python --no-cache -r requirements.txt \
    # Aggressively prune non-runtime scientific subtrees (keep numpy/testing required by scipy array_api_compat)
    && find /opt/venv -type d \( \
        -name "tests" -o -name "test" -o -name "widget" \
        -o -name "doc" -o -name "docs" -o -name "examples" -o -name "benchmarks" \
        -o -name "f2py" -o -name "datasets" -o -name "__pycache__" \
    \) -prune -exec rm -rf {} + \
    && find /opt/venv -type f \( \
        -name "*.pyc" -o -name "*.pyo" -o -name "*.a" -o -name "*.h" \
        -o -name "*.pxd" -o -name "*.c" -o -name "*.cpp" -o -name "*.pyx" \
    \) -delete

FROM python:3.12-slim-bookworm AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH"

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/* /usr/share/doc /usr/share/man /tmp/* \
    && rm -rf /usr/local/lib/python3.12/ensurepip \
              /usr/local/lib/python3.12/idlelib \
              /usr/local/lib/python3.12/turtledemo \
              /usr/local/lib/python3.12/pydoc_data \
              /usr/local/lib/python3.12/site-packages/pip* \
    && groupadd --system --gid 10001 appgroup \
    && useradd --system --uid 10001 --gid appgroup --no-create-home appuser

COPY --from=builder /opt/venv /opt/venv
COPY --chown=appuser:appgroup app ./app

USER appuser

# Build-time smoke check: guarantees all ML runtime imports (LightGBM, CatBoost, SciPy, DuckDB) succeed
RUN python -c "import app.main"

EXPOSE 8002

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8002/health', timeout=3)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8002", "--no-access-log"]
