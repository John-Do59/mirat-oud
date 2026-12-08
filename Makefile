.PHONY: help up up-backend dev down build logs ps ml-shell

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
