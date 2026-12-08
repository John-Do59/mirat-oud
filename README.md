# Mir'at Oud — مِرْآة العُود

> **Oriental Fragrance & Dupe Intelligence — by Mory AI Labs**

**Mir'at Oud** (*« Le Miroir du Oud »*) est une application web d'intelligence olfactive construite autour d'une **architecture multiservices conteneurisée (Docker)**, combinant Machine Learning (**CatBoost + SHAP**, similarité vectorielle) et design **Liquid Glass (iOS 26)**.

---

## Architecture Multiservices

```text
mirat-oud/
├── docker-compose.yml            # Stack complète (gateway, web, catalog-api, ml-service, redis, ml-pipeline)
├── docker-compose.dev.yml        # Overrides développement (hot-reload Python)
├── Makefile                      # Raccourcis Docker Compose (up, dev, down, logs, ml-shell)
├── .env.example                  # Variables globales Docker Compose
├── docs/
│   ├── PROJECT_BRIEF.md          # Document de cadrage complet
│   └── ARCHITECTURE.md           # Schéma & contrats inter-services
├── infra/
│   └── nginx/
│       └── nginx.conf            # Reverse proxy / API Gateway unifié (:8080)
├── shared/
│   └── schemas/                  # Contrats de données partagés entre services
├── services/
│   ├── web/                      # Frontend Next.js (App Router, Liquid Glass, Supabase SSR) + Dockerfile
│   ├── catalog-api/              # FastAPI (:8001) — Recherche & catalogue parfums + cache Redis + Dockerfile
│   ├── ml-service/               # FastAPI (:8002) — Inférence dupes orientaux & CatBoost/SHAP + Dockerfile
│   └── ml-pipeline/              # Jobs offline (profil Docker `ml`) — data prep & entraînement + Dockerfile
└── supabase/
    └── migrations/
        └── 001_init_schema.sql   # Tables profiles, saved_perfumes, saved_dupes + RLS strictes
```

Voir [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) et [docs/PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md) pour les détails complets.

---

## Démarrage rapide avec Docker

```bash
# 1. Copier les variables d'environnement
cp .env.example .env

# 2. Démarrer les services backend (Redis + Catalog API + ML Service)
make up-backend

# 3. Ou démarrer toute la stack (une fois le frontend initialisé en Phase 4)
make up
```

### Vérification des endpoints de santé
- Gateway : `GET http://localhost:8080/health`
- Catalog API : `GET http://localhost:8001/health`
- ML Service : `GET http://localhost:8002/health`

---

## Feuille de route (`develop`)

- [x] **Phase 1 — Socle GitHub, Architecture Multiservices, Docker & Supabase SQL :** Arborescence `services/`, `infra/nginx`, `docker-compose.yml`, `Makefile` et `supabase/migrations/001_init_schema.sql`.
- [ ] **Phase 2 — Pipeline Data & Modèles ML (`services/ml-pipeline`) :** Nettoyage du dataset `ledecanteur/fragrantica-perfumes`, moteur de dupes orientaux et entraînement CatBoost + SHAP.
- [ ] **Phase 3 — Services Backend FastAPI (`catalog-api` & `ml-service`) :** Endpoints `/api/v1/perfumes/search`, `/api/v1/dupes/{id}`, `/api/v1/predict/performance` + cache Redis.
- [ ] **Phase 4 — Frontend Liquid Glass & Auth Supabase (`services/web`) :** Interface Next.js bilingue **Mir'at Oud / مِرْآة العُود**, orbes dynamiques, capsules d'ingrédients détourées et espace utilisateur Supabase.
