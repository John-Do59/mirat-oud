.PHONY: help up up-backend dev down build logs ps ml-shell ml-ingest ml-medallion ml-train ml-benchmark

help:
	@echo "Mir'at Oud — Commandes Docker Compose"
	@echo "  make up-backend  Démarre redis + catalog-api + ml-service"
	@echo "  make up          Démarre toute la stack (gateway + web + apis + redis)"
	@echo "  make dev         Démarre la stack avec hot-reload Python"
	@echo "  make down        Arrête et supprime les conteneurs"
	@echo "  make build       Reconstruit toutes les images Docker"
	@echo "  make logs        Affiche les logs en direct"
	@echo "  make ps          Liste l'état des services"
	@echo "  make ml-shell    Ouvre un shell dans le conteneur ml-pipeline"
	@echo "  make ml-ingest   Télécharge le dataset Kaggle dans data/raw/"
	@echo "  make ml-medallion Exécute le pipeline Médaillon (bronze -> silver -> gold)"
	@echo "  make ml-train    Entraîne le moteur de dupes et CatBoost + SHAP"
	@echo "  make ml-benchmark Compare 6 familles de modèles ML (Ridge, RF, HGB, LightGBM, CatBoost)"

up-backend:
	docker compose up -d --build redis catalog-api ml-service

up:
	docker compose up -d --build

dev:
	docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build

down:
	docker compose down

build:
	docker compose build

logs:
	docker compose logs -f --tail=100

ps:
	docker compose ps

ml-shell:
	docker compose --profile ml run --rm ml-pipeline /bin/bash

ml-ingest:
	docker compose --profile ml run --rm ml-pipeline python scripts/ingest_raw.py

ml-medallion:
	docker compose --profile ml run --rm ml-pipeline python scripts/run_medallion.py

ml-train:
	docker compose --profile ml run --rm ml-pipeline python scripts/run_ml_training.py

ml-benchmark:
	docker compose --profile ml run --rm ml-pipeline python scripts/benchmark_models.py
