# Architecture Multiservices — Mir'at Oud (مِرْآة العُود)

## Vue d'ensemble

Mir'at Oud suit une **architecture multiservices conteneurisée avec Docker Compose**, séparant clairement :

1. **La présentation (`services/web`)** — Application Next.js (App Router, Tailwind CSS, Liquid Glass, Supabase SSR Auth).
2. **La passerelle (`infra/nginx`)** — Reverse proxy Nginx unifiant le frontend et les APIs sous une origine unique (`:8080`).
3. **Le service Catalogue (`services/catalog-api`)** — FastAPI asynchrone gérant la recherche de parfums, les fiches olfactives et le cache Redis.
4. **Le service d'Inférence ML (`services/ml-service`)** — FastAPI dédié au moteur de dupes orientaux (Cosine Similarity / k-NN pondérée) et aux prédictions CatBoost + SHAP.
5. **Le pipeline ML offline (`services/ml-pipeline`)** — Conteneur batch (profil Compose `ml`) qui prépare le dataset Kaggle `ledecanteur/fragrantica-perfumes` + `custom_releases.json` et exporte les artefacts dans un volume monté en lecture seule par `ml-service`.
6. **Le cache (`redis`)** — Cache des recherches fréquentes, top dupes et scores SHAP.
7. **La persistance & Auth (`supabase/`)** — Base Postgres + Row Level Security (`profiles`, `saved_perfumes`, `saved_dupes`) + Supabase Auth.

```mermaid
flowchart LR
    Client["Navigateur (Liquid Glass UI)"] --> Gateway["Nginx Gateway (:8080)"]
    Gateway -->|"/"| Web["services/web (Next.js :3000)"]
    Gateway -->|"/api/v1/perfumes/*"| Catalog["services/catalog-api (FastAPI :8001)"]
    Gateway -->|"/api/v1/dupes/* & /api/v1/predict/*"| ML["services/ml-service (FastAPI :8002)"]
    Web <-->|"Auth & Garde-robe (RLS)"| Supabase["Supabase (Auth + Postgres)"]
    Catalog <--> Redis["Redis Cache (:6379)"]
    ML <--> Redis
    Pipeline["services/ml-pipeline (batch profile: ml)"] -->|"Exporte .cbm / .joblib / .npz"| Artifacts[("Volume ml-pipeline/models")]
    Artifacts -->|"Lecture seule (:ro)"| ML
```

---

## Services & Ports locaux

| Service | Technologie | Port interne | Port hôte par défaut | Rôle |
| --- | --- | --- | --- | --- |
| `gateway` | Nginx 1.27 | `80` | `8080` | Point d'entrée HTTP unifié |
| `web` | Next.js (App Router) | `3000` | `3000` | Interface Liquid Glass bilingue |
| `catalog-api` | FastAPI + Uvicorn | `8001` | `8001` | Recherche parfums & fiches olfactives |
| `ml-service` | FastAPI + CatBoost + SHAP | `8002` | `8002` | Dupes orientaux & prédiction tenue/sillage |
| `redis` | Redis 7.4 | `6379` | `6379` | Cache distribué |
| `ml-pipeline` | Python 3.12 (profil `ml`) | — | — | Préparation dataset & entraînement modèles |

---

## Flux d'entraînement & déploiement des modèles

1. Déposer le dataset Kaggle dans `services/ml-pipeline/data/raw/`.
2. Exécuter le pipeline dans Docker :
   ```bash
   docker compose --profile ml run --rm ml-pipeline python scripts/prepare_data.py
   docker compose --profile ml run --rm ml-pipeline python scripts/train_similarity.py
   docker compose --profile ml run --rm ml-pipeline python scripts/train_performance.py
   ```
3. Les artefacts générés dans `services/ml-pipeline/models/` sont montés en lecture seule (`/artifacts:ro`) dans `ml-service`.
