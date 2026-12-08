FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /pipeline

RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY scripts ./scripts
COPY data/custom_releases.json ./data/custom_releases.json
RUN mkdir -p /pipeline/data/raw /pipeline/data/bronze /pipeline/data/silver /pipeline/data/gold /pipeline/models

CMD ["python", "--version"]
