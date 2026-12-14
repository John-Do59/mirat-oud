# Mir'at Oud — مِرْآة العُود

> **Oriental Fragrance & Dupe Intelligence — by Mory AI Labs**
> Projet de certification **RNCP Niveau 6 — Développeur en Intelligence Artificielle (`RNCP37827`, 21/21 compétences)**

**Mir'at Oud** (*« Le Miroir du Oud »*) est une plateforme complète d'intelligence olfactive dédiée à la parfumerie orientale et à la recherche d'alternatives (*dupes*), construite sur une **architecture multiservices conteneurisée**, un entrepôt hybride **DuckDB OLAP + Supabase PostgreSQL OLTP (RLS)**, deux moteurs ML en production (**Two-Stage Learning-to-Rank LightGBM v4** & **CatBoost + Exact TreeSHAP v3**), une chaîne **MLOps complète** (Prometheus/Grafana, PSI/KS Drift, MLflow Registry) et une interface **Next.js 15 Dark Mode Liquid Glass**.

---

## Chiffres Clés du Projet

| Axe | Indicateur vérifié |
| :--- | :--- |
| **Catalogue & Données** | **`140 237`** parfums (`7 887` maisons orientales, `71` maisons, `2 584` notes, `45` concepts canoniques couvrant `93,68 %`, `180` paires curatées, `464` prix e-commerce vérifiés — 0 prix inventé) |
| **Moteur Dupe IA (v4 Two-Stage)** | Benchmark curaté *zero-touch* (`137` refs, `overlap = 0`) : **`P@1 = 38,69 %`** (`+89,3 %` vs Stage-1), **`HitRate@10 = 68,61 %`**, **`Graded NDCG@10 = 0,5014`** (`+51,5 %`), latence Stage-2 **`1,13 ms`** |
| **Prédicteur Performance (v3)** | **CatBoost #1 sur 6 familles** (`486` features) : Tenue **`R² = 0,5396`** (`Spearman = 0,7417`, `60,7 %` du Noise Ceiling), Sillage **`R² = 0,4571`**, Saison Top-2 **`86,92 %`**, Jour/Nuit **`82,40 %`**, **TreeSHAP exact (`additivity = 0.0`)** |
| **Qualité, Tests & CI/CD** | **`69/69`** tests `pytest` PASS (dont parité Training-Serving `atol=1e-5`), **`20/20`** Data Contracts PASS, **`14/14`** CI Quality Gates PASS, **`4`** jobs GitHub Actions CI + CD GHCR |
| **Sécurité & RGPD** | JWT asymétrique **ES256/JWKS**, **RLS strict** Supabase (`eu-west-3`), consentement Art. 7, export JSON Art. 20, suppression `delete_my_account()` Art. 17, Nginx rate limiting (`429`), 0 PII / 0 image tierce dans DuckDB |

---

## Portail de Documentation Technique

Toute la documentation technique et de certification est centralisée dans [`docs/`](./docs/) :

| Domaine | Document | Contenu détaillé |
| :--- | :--- | :--- |
| **Cadrage Produit** | [docs/PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md) | Problématique, personas, périmètre fonctionnel, charte Liquid Glass |
| **Architecture Globale** | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Schéma multiservices complet, flux réseau, ports & responsabilités |
| **Bases de Données (MCD / MLD)** | [docs/DATA_MODELING_MCD_MLD.md](docs/DATA_MODELING_MCD_MLD.md) | **MCD global**, **MLD Supabase OLTP** (tables, contraintes, triggers, RLS), **MLD DuckDB Gold OLAP** (6 tables + 4 vues) & migrations |
| **Sources & Pipeline Médaillon** | [docs/DATA_SOURCES_AND_MEDALLION.md](docs/DATA_SOURCES_AND_MEDALLION.md) | Combo 3 Briques, manifestes SHA-256, règles Bronze → Silver → Gold, taxonomie 45 notes & garde-fous prix |
| **Machine Learning & Notebooks** | [docs/ML_METHODOLOGY_AND_NOTEBOOKS.md](docs/ML_METHODOLOGY_AND_NOTEBOOKS.md) | Protocole zéro-fuite, benchmarks (12 configs Stage-1, 7 modèles LTR, 6 familles perf), Noise Ceiling, SHAP & guide des **5 notebooks** |
| **Docker & Optimisation** | [docs/DOCKER_DEPLOYMENT.md](docs/DOCKER_DEPLOYMENT.md) | Builds multi-stage ultra-légers (`uv` / `node:22-alpine`), non-root, profils Compose (`default`, `ml`, `monitoring`) |
| **MLOps & Monitoring** | [docs/MLOPS_MONITORING.md](docs/MLOPS_MONITORING.md) | Prometheus `/metrics`, alertes SLA, Grafana 8 panneaux, Data Contracts, Data Drift **PSI/KS**, **MLflow Registry `@champion`** |
| **CI/CD GitHub Actions** | [docs/CICD_PIPELINE.md](docs/CICD_PIPELINE.md) | Workflows CI (`ci.yml`), CD GHCR (`cd-release.yml`), Dependabot & `ci_quality_gate.py` |
| **Conformité RGPD** | [docs/RGPD_COMPLIANCE.md](docs/RGPD_COMPLIANCE.md) | Registre de traitement, bases légales, Art. 7/13/15/17/20, politique de confidentialité |
| **Certification RNCP 6** | [docs/RNCP6_COMPETENCES_MATRIX.md](docs/RNCP6_COMPETENCES_MATRIX.md) | Matrice officielle des **21/21 compétences `RNCP37827`** + [Plan Rapport 40p](docs/RNCP6_RAPPORT_STRUCTURE_40P.md) + [Soutenance 90 min](docs/RNCP6_SOUTENANCE_90MIN_SLIDES.md) |

---

## Arborescence du Dépôt

```text
mirat-oud/
├── .github/
│   ├── workflows/
│   │   ├── ci.yml                     # CI 4 jobs (ML/Quality Gate, FastAPI matrix, Next.js, Docker Buildx)
│   │   └── cd-release.yml             # CD publication images multi-stage sur GHCR
│   └── dependabot.yml                 # Veille CVE hebdomadaire (pip, npm, docker, actions)
├── docs/                              # Documentation technique complète & dossier RNCP 37827
├── infra/
│   ├── nginx/nginx.conf               # API Gateway (:8080) + Rate Limiting + Security Headers
│   ├── prometheus/                    # prometheus.yml + alerts.yml (4 règles SLA)
│   └── grafana/                       # Provisioning + dashboard mirat-oud-mlops.json
├── services/
│   ├── web/                           # Frontend Next.js 15 (Liquid Glass, Supabase SSR, standalone Dockerfile)
│   ├── catalog-api/                   # FastAPI (:8001) — DuckDB :ro, Redis, Auth JWKS, /metrics
│   ├── ml-service/                    # FastAPI (:8002) — Dupes Two-Stage v4, CatBoost SHAP, Auth JWT, /metrics
│   └── ml-pipeline/                   # Médaillon 3 Briques, 5 Notebooks, Data Contracts, PSI/KS Drift, MLflow
├── supabase/
│   └── migrations/                    # 001_init_schema.sql, 002_enrichment_prices.sql, 003_rgpd_compliance.sql
├── docker-compose.yml                 # Stack complète + profils `ml` et `monitoring`
└── .env.example                       # Modèle des variables d'environnement
```

---

## Démarrage Rapide

### 1. Avec Docker Compose (recommandé)

```bash
cp .env.example .env
# Compléter NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY et GRAFANA_ADMIN_PASSWORD

# Démarrer l'application complète (Gateway :8080, Web :3000, APIs, Redis)
docker compose up -d

# Optionnel : démarrer également Prometheus (:9090) et Grafana (:3001)
docker compose --profile monitoring up -d
```

### 2. Exécuter les vérifications qualité & tests en local

```bash
# Garde-fou qualité complet (référentiels, notebooks, RGPD/RLS, secrets, contrats Gold & seuils ML)
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/ci_quality_gate.py --with-artifacts

# Tests Python (69 tests au total)
services/ml-pipeline/.venv/bin/pytest services/ml-pipeline/tests -v
.venv/bin/pytest services/catalog-api/tests -v
.venv/bin/pytest services/ml-service/tests -v

# Typecheck & build Next.js
npm --prefix services/web run typecheck && npm --prefix services/web run build
```

---

## Statut des Jalons (`develop`)

- [x] **Phase 1 — Socle GitHub, Architecture Multiservices, Docker & Supabase SQL** (RLS strict)
- [x] **Phase 2 — Pipeline Médaillon 3 Briques & Modèles ML v3/v4** (5 Notebooks, Two-Stage LTR LightGBM + CatBoost SHAP)
- [x] **Phase 3 — Services Backend FastAPI & Auth JWT Supabase** (`catalog-api`, `ml-service`, Redis, JWKS ES256)
- [x] **Phase 4 — Frontend Next.js 15 Liquid Glass & RGPD Complet** (`/explorer`, `/parfum/[id]`, `/predicteur`, `/garde-robe`, `/confidentialite`)
- [x] **Phase 5 — Industrialisation RNCP 6** (Docker multi-stage optimisé, Prometheus/Grafana, PSI/KS Drift, MLflow Registry `@champion`, CI/CD GitHub Actions, Audit Sécurité & Matrice 21 compétences)
