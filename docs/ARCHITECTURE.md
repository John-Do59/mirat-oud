# Architecture Multiservices — Mir'at Oud (مِرْآة العُود)

## Vue d'ensemble

Mir'at Oud suit une **architecture multiservices conteneurisée avec Docker Compose**, séparant clairement les responsabilités **OLTP vs OLAP**, **Entraînement vs Inférence**, et **Public vs Privé** :

1. **La passerelle (`infra/nginx`)** — Reverse proxy Nginx 1.27 unifiant le frontend et les APIs (`:8080`), avec compression Gzip, en-têtes de sécurité (`server_tokens off`, `X-Content-Type-Options`, `X-Frame-Options`, `Permissions-Policy`), **rate limiting** (`30r/s` catalogue, `10r/s` inférence ML, statut `429`), et isolation stricte des endpoints `/metrics`.
2. **La présentation (`services/web`)** — Application Next.js 15 (App Router, React 19, TypeScript, Tailwind v4, *Dark Mode Liquid Glass*), authentification SSR Supabase (`middleware.ts` protégeant `/predicteur` et `/garde-robe`) et assets `.webp` propriétaires (`1,25 Mo`).
3. **Le service Catalogue (`services/catalog-api`)** — FastAPI asynchrone (`127.0.0.1:8001`) interrogeant **DuckDB OLAP (`gold/mirat_oud.duckdb` monté `:ro`)** sur `140 237` parfums et `2 584` notes canoniques, avec recherche tolérante aux abréviations (`YSL`, `PdM`, `MFK`), cache Redis et métriques Prometheus `/metrics`.
4. **Le service d'Inférence ML (`services/ml-service`)** — FastAPI dédié (`127.0.0.1:8002`, sans `scikit-learn` en prod) servant **3 moteurs IA** :
   - **Moteur 1 — Two-Stage Oriental Dupe v4** (Stage-1 Cosine CSR + Stage-2 **LightGBM LambdaRank** natif `reranker_model.txt`, `1,13 ms`).
   - **Moteur 2 — CatBoost v3 + Exact TreeSHAP** (Tenue, Sillage, Saisonnalité), avec `POST /api/v1/predict/performance` protégé par **JWT Supabase ES256/JWKS**.
   - **Moteur 3 — Simulateur de Layering Oriental (`layering_v1`)** : matrice statistique `Smoothed_NPMI` (`affinity_matrix.json`, `122 Ko`, 0 pickle) + inférence contrefactuelle CatBoost/TreeSHAP (`POST /api/v1/layering/simulate` protégé par **JWT Supabase**, `GET /api/v1/layering/suggest/{id}` scannant `7 540` partenaires orientaux/attars en `< 90 ms`).
5. **Le pipeline Data & MLOps (`services/ml-pipeline`)** — Conteneur batch (`--profile ml`) organisé en **Médaillon (`raw` → `bronze` → `silver` → `gold`)** « Combo 3 Briques » (Fragrantica × 2 + E-commerce prix conservateur + Taxonomie 45 notes & 180 paires curatées), **20 Data Contracts**, détection de **Data Drift (PSI + KS-test)**, et tracking/registry **MLflow (`@champion`)**.
6. **Le cache (`redis`)** — Redis 7.4 (`127.0.0.1:6379`, `128mb` LRU) avec dégradation gracieuse.
7. **La persistance Utilisateur & Auth (`supabase/`)** — PostgreSQL OLTP hébergé en UE (`eu-west-3`, Paris) avec **Row Level Security strict** (`profiles`, `saved_perfumes`, `saved_dupes`) et conformité RGPD complète (`003_rgpd_compliance.sql`, `delete_my_account()`).
8. **L'observabilité (`infra/prometheus`, `infra/grafana`)** — Stack optionnelle (`--profile monitoring`) scrapant les endpoints `/metrics` sur le réseau interne `mirat-net` avec 4 règles d'alerte SLA et un dashboard Grafana pré-provisionné.

```mermaid
flowchart LR
    Client["Navigateur (Liquid Glass UI)"] --> Gateway["Nginx Gateway (:8080)\nRate Limiting + Security Headers"]
    Gateway -->|"/"| Web["services/web (Next.js 15 :3000)"]
    Gateway -->|"/api/v1/perfumes,notes,houses,auth"| Catalog["catalog-api (FastAPI :8001)"]
    Gateway -->|"/api/v1/dupes,predict,layering"| ML["ml-service (FastAPI :8002)\nTwo-Stage LTR v4 + CatBoost SHAP + Layering NPMI"]
    Web <-->|"Auth JWT & Garde-Robe (RLS)"| Supabase["Supabase (eu-west-3)\nAuth JWKS + Postgres OLTP"]
    ML -.->|"Vérification JWKS ES256"| Supabase
    Catalog <--> Redis["Redis 7.4 (:6379)"]
    ML <--> Redis
    Catalog -->|"Lecture seule (:ro)"| DuckDB[("DuckDB Gold OLAP\n140 237 parfums")]
    ML -->|"Lecture seule (:ro)"| DuckDB
    ML -->|"Lecture seule (:ro)"| Artifacts[("Modèles ML\n.cbm / .txt / .npz / .json")]
    Pipeline["ml-pipeline (profile: ml)\nMedallion + Drift + MLflow"] -->|"Atomic Swap & Export"| DuckDB
    Pipeline --> Artifacts
    Prom["Prometheus (:9090)\nprofile: monitoring"] -.->|"Scrape /metrics (mirat-net)"| Catalog
    Prom -.->|"Scrape /metrics (mirat-net)"| ML
    Grafana["Grafana (:3001)"] --> Prom
```

---

## Services & Ports locaux

| Service | Technologie | Port interne | Exposition hôte | Rôle |
| --- | --- | --- | --- | --- |
| `gateway` | Nginx 1.27 Alpine | `80` | `0.0.0.0:8080` | Point d'entrée HTTP unifié + Rate Limiting |
| `web` | Next.js 15 Standalone | `3000` | `0.0.0.0:3000` | Interface Liquid Glass bilingue FR/AR |
| `catalog-api` | FastAPI + DuckDB `:ro` | `8001` | `127.0.0.1:8001` | Recherche 140k+ parfums & fiches olfactives |
| `ml-service` | FastAPI + LightGBM + CatBoost | `8002` | `127.0.0.1:8002` | Dupes Two-Stage v4, Tenue/Sillage SHAP & Layering NPMI |
| `redis` | Redis 7.4 Alpine (`128mb` LRU) | `6379` | `127.0.0.1:6379` | Cache distribué |
| `ml-pipeline` | Python 3.12 (`--profile ml`) | — | — | Médaillon, Entraînement, Contracts, Drift, MLflow |
| `prometheus` | Prometheus v2.45 (`--profile monitoring`) | `9090` | `127.0.0.1:9090` | Collecte `/metrics` & alertes SLA |
| `grafana` | Grafana OSS 10 (`--profile monitoring`) | `3000` | `127.0.0.1:3001` | Dashboards API, ML & Prediction Drift |

---

## Architecture Médaillon & Flux Data / MLOps

```text
services/ml-pipeline/data/
├── raw/        # Sources Kaggle immuables (ledecanteur, olga, ecommerce) + manifestes SHA-256
├── reference/  # Versionné Git : notes_taxonomy.json (45), oriental_dupes_ground_truth.csv (180), fx_rates.json
├── bronze/     # Ingestion Parquet typée + source_lineage
├── silver/     # Déduplication, canonisation notes, maisons orientales, prix vérifiés (464)
└── gold/       # 6 tables Parquet + mirat_oud.duckdb (Atomic Rebuild-and-Swap)
```

1. **Ingestion Multi-Sources :** `python services/ml-pipeline/scripts/ingest_sources.py --sources primary olga ecommerce`
2. **Pipeline Médaillon :** `python services/ml-pipeline/scripts/run_medallion.py`
3. **Orchestrateur MLOps v4 (3 systèmes ML) :** `python services/ml-pipeline/scripts/run_ml_training.py`
   *(Data Contracts → Similarity v3 → CatBoost v3 → Reranker v4 → Layering NPMI v1 → Baseline Drift PSI/KS → Sync MLflow `@champion`)*

---

## Documentation complémentaire
- [Modélisation des Données — MCD & MLD (Supabase OLTP & DuckDB OLAP)](./DATA_MODELING_MCD_MLD.md)
- [Sources de Données & Pipeline Médaillon 3 Briques](./DATA_SOURCES_AND_MEDALLION.md)
- [Méthodologie Machine Learning & Guide des 6 Notebooks](./ML_METHODOLOGY_AND_NOTEBOOKS.md)
- [Déploiement Docker Optimisé](./DOCKER_DEPLOYMENT.md)
- [MLOps, Prometheus/Grafana & Détection de Drift](./MLOPS_MONITORING.md)
- [Pipelines CI/CD GitHub Actions](./CICD_PIPELINE.md)
- [Conformité RGPD](./RGPD_COMPLIANCE.md)
- [Matrice des 21 Compétences RNCP37827](./RNCP6_COMPETENCES_MATRIX.md)
- [Plan du Rapport de Certification 40 pages](./RNCP6_RAPPORT_STRUCTURE_40P.md)
- [Conducteur de Soutenance 90 min & 32 Slides](./RNCP6_SOUTENANCE_90MIN_SLIDES.md)
