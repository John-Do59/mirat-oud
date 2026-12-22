# Architecture Multiservices — Mir'at Oud (مِرْآة العُود)

## Vue d'ensemble

Mir'at Oud suit une **architecture multiservices conteneurisée avec Docker Compose**, séparant clairement les responsabilités **OLTP vs OLAP**, **Entraînement vs Inférence**, et **Public vs Privé**. Ce choix a été préféré à un **monolithe** (qui couplerait les dépendances ML lourdes au catalogue et mélangerait PII et données analytiques), au **100 % Serverless** (pénalisé par les *cold starts* sur le chargement de DuckDB `138 Mo` et des modèles CatBoost/LightGBM) et à **Kubernetes** (sur-dimensionné en v1) : les modèles restent chauds en RAM (`< 20 ms`), chaque service a son image multi-stage optimisée, et la bascule vers un orchestrateur distribué reste naturelle en v2 :

1. **La passerelle (`infra/nginx`)** — Reverse proxy Nginx 1.27 unifiant le frontend et les APIs (`:8080`), avec compression Gzip, en-têtes de sécurité (`server_tokens off`, `X-Content-Type-Options`, `X-Frame-Options`, `Permissions-Policy`), **rate limiting** (`30r/s` catalogue, `10r/s` inférence ML, statut `429`), et isolation stricte des endpoints `/metrics`.
2. **La présentation (`services/web`)** — Application Next.js 15 (App Router, React 19, TypeScript, Tailwind v4, *Dark Mode Liquid Glass*), authentification SSR Supabase (`middleware.ts` protégeant `/predicteur` et `/garde-robe`) et assets `.webp` propriétaires (`1,25 Mo`).
3. **Le service Catalogue (`services/catalog-api`)** — FastAPI asynchrone (`127.0.0.1:8001`) interrogeant **DuckDB OLAP (`gold/mirat_oud.duckdb` monté `:ro`)** sur `140 237` parfums, `2 584` notes canoniques, **`55` molécules PubChem NIH** (`/api/v1/notes/molecules`) et **`160` maisons Scento** (`/api/v1/houses/metadata`), avec recherche tolérante aux abréviations (`YSL`, `PdM`, `MFK`), cache Redis et métriques Prometheus `/metrics`.
4. **Le service d'Inférence ML (`services/ml-service`)** — FastAPI dédié (`127.0.0.1:8002`, sans `scikit-learn` en prod) servant **3 moteurs IA (v1.1)** :
   - **Moteur 1 — Two-Stage Oriental Dupe v4.1** (Stage-1 Cosine CSR 55 concepts + Stage-2 **LightGBM LambdaRank** natif `reranker_model.txt`, `1,83 ms`, `P@1 = 41,61 %` Zero-Touch).
   - **Moteur 2 — CatBoost v3.1 + Exact TreeSHAP** (`499` features incluant 3 descripteurs physico-chimiques **PubChem NIH** : masse molaire, XLogP, TPSA), avec `POST /api/v1/predict/performance` protégé par **JWT Supabase ES256/JWKS**.
   - **Moteur 3 — Simulateur de Layering Oriental (`layering_v1`)** : matrice statistique `Smoothed_NPMI` (`55` concepts × `65` accords, `affinity_matrix.json`, 0 pickle) + inférence contrefactuelle CatBoost/TreeSHAP (`POST /api/v1/layering/simulate` protégé par **JWT Supabase**, `GET /api/v1/layering/suggest/{id}` scannant les partenaires orientaux/attars en `< 90 ms`).
5. **Le pipeline Data & MLOps (`services/ml-pipeline`)** — Conteneur batch (`--profile ml`) organisé en **Médaillon (`raw` → `bronze` → `silver` → `gold`)** « **4 Briques Multi-Sources 2026** » (Kaggle × 3 + **2 APIs REST HTTP** `Frankfurter v2` BCE & `PubChem PUG-REST` NIH + **2 datasets Hugging Face Open Data `CC BY 4.0`** `10ml/perfume-dupe-prices` & `scento/perfume-database` + référentiels Git `55` concepts & `180` paires curatées), **24 Data Contracts**, détection de **Data Drift (PSI + KS-test)**, et tracking/registry **MLflow (`@champion`)**.
6. **Le cache (`redis`)** — Redis 7.4 (`127.0.0.1:6379`, `128mb` LRU) avec dégradation gracieuse.
7. **La persistance Utilisateur & Auth (`supabase/`)** — PostgreSQL OLTP hébergé en UE (`eu-west-3`, Paris) avec **Row Level Security strict** (`profiles`, `saved_perfumes`, `saved_dupes`, `saved_predictions`), conformité RGPD complète (`003_rgpd_compliance.sql`, `delete_my_account()`) et **procédures SQL périodiques de tri/purge** (`supabase/procedures/rgpd_retention_audit.sql`).
8. **L'observabilité (`infra/prometheus`, `infra/grafana`)** — Stack optionnelle (`--profile monitoring`) scrapant les endpoints `/metrics` sur le réseau interne `mirat-net` avec 4 règles d'alerte SLA (incluant `layering_v1` dans `MiratMLComponentNotReady`) et un dashboard Grafana pré-provisionné.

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
├── raw/        # Sources Kaggle + Hugging Face Open Data (10ml, scento) + manifestes SHA-256
├── reference/  # Versionné Git : notes_taxonomy.json (55), pubchem_note_molecules.json (55), oriental_dupes_ground_truth.csv (180), fx_rates.json (Frankfurter BCE)
├── bronze/     # Ingestion Parquet typée + source_lineage
├── silver/     # Déduplication, canonisation 55 concepts (97,30 %), 71 maisons orientales, 680 prix vérifiés (242 EUR 2026 + 463 eBay)
└── gold/       # 8 tables Parquet + mirat_oud.duckdb (138,42 Mo, 8 tables, 9 index, 4 vues — Atomic Rebuild-and-Swap)
```

1. **Ingestion Multi-Sources (4 natures techniques) :** `python services/ml-pipeline/scripts/ingest_sources.py --sources all`
2. **Pipeline Médaillon :** `python services/ml-pipeline/scripts/run_medallion.py`
3. **Orchestrateur MLOps v4.1 (3 systèmes ML) :** `python services/ml-pipeline/scripts/run_ml_training.py`
   *(24 Data Contracts → Similarity v3.1 → CatBoost v3.1 PubChem → Reranker v4.1 → Layering NPMI v1.1 → Baseline Drift PSI/KS → Sync MLflow `@champion`)*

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
