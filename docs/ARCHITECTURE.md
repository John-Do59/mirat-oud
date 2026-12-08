# Architecture Multiservices — Mir'at Oud (مِرْآة العُود)

## Vue d'ensemble

Mir'at Oud suit une **architecture multiservices conteneurisée avec Docker Compose**, séparant clairement :

1. **La présentation (`services/web`)** — Application Next.js (App Router, Tailwind CSS, Liquid Glass, Supabase SSR Auth).
2. **La passerelle (`infra/nginx`)** — Reverse proxy Nginx unifiant le frontend et les APIs sous une origine unique (`:8080`).
3. **Le service Catalogue (`services/catalog-api`)** — FastAPI asynchrone interrogeant **DuckDB (`gold/mirat_oud.duckdb` monté `:ro`)** pour la recherche de parfums, les fiches olfactives et les filtres, avec cache Redis.
4. **Le service d'Inférence ML (`services/ml-service`)** — FastAPI dédié au moteur de dupes orientaux (Cosine Similarity / k-NN pondérée) et aux prédictions CatBoost + SHAP.
5. **Le pipeline ML offline (`services/ml-pipeline`)** — Conteneur batch (profil Compose `ml`) organisé en **architecture Médaillon (`raw` → `bronze` → `silver` → `gold`)** en **Parquet + DuckDB**. Il ingère le dataset Kaggle `ledecanteur/fragrantica-perfumes` + `custom_releases.json`, matérialise l'entrepôt analytique `gold/mirat_oud.duckdb` (monté en lecture seule dans `catalog-api` et `ml-service`) et exporte les artefacts ML dans un volume monté en lecture seule par `ml-service`.
6. **Le cache (`redis`)** — Cache des recherches fréquentes, top dupes et scores SHAP.
7. **La persistance Utilisateur & Auth (`supabase/`)** — Base Postgres OLTP + Row Level Security (`profiles`, `saved_perfumes`, `saved_dupes`) + Supabase Auth (séparée du moteur analytique OLAP DuckDB).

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

## Architecture Médaillon & Flux Data / ML

```text
services/ml-pipeline/data/
├── raw/        # Fichiers Kaggle bruts immuables (perfumes.csv / perfumes.jsonl) + manifest.json
├── bronze/     # Ingestion Parquet typée 1:1 + métadonnées (source, ingested_at)
├── silver/     # Nettoyage, parsing notes/accords, maisons orientales, 5 familles, fusion custom_releases.json
└── gold/       # Tables Parquet prêtes à consommer + base analytique DuckDB (mirat_oud.duckdb)
```

1. **Ingestion Raw (`kagglehub`) :**
   ```bash
   python services/ml-pipeline/scripts/ingest_raw.py
   ```
2. **Pipeline Médaillon (`bronze` → `silver` → `gold`) :**
   ```bash
   python services/ml-pipeline/scripts/build_bronze.py
   python services/ml-pipeline/scripts/build_silver.py
   python services/ml-pipeline/scripts/build_gold.py
   ```
3. **Entraînement des modèles ML :**
   ```bash
   docker compose --profile ml run --rm ml-pipeline python scripts/train_similarity.py
   docker compose --profile ml run --rm ml-pipeline python scripts/train_performance.py
   ```
4. Les tables Gold (`services/ml-pipeline/data/gold/`) et les artefacts ML (`services/ml-pipeline/models/`) sont montés en lecture seule (`/data:ro`, `/artifacts:ro`) dans `catalog-api` et `ml-service`.
