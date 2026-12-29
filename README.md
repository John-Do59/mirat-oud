<p align="center">
  <img src="docs/assets/mirat-oud-hero-banner.webp" alt="Mir'at Oud — مِرْآة العُود | Oriental Fragrance & Dupe Intelligence" width="100%" />
</p>

<h1 align="center">Mir'at Oud — مِرْآة العُود</h1>

<p align="center">
  <strong>Plateforme d'Intelligence Olfactive &amp; Parfumerie Orientale — <a href="https://miratoud.com">miratoud.com</a></strong><br />
  <em>Découvrez les meilleures alternatives orientales, prédisez tenue, sillage et saisonnalité via IA explicable (CatBoost + PubChem + TreeSHAP) et composez vos accords de layering.</em>
</p>

<p align="center">
  <a href="https://miratoud.com"><img src="https://img.shields.io/badge/Live-miratoud.com-D4AF37?style=flat-square&logo=cloudflare&logoColor=white" alt="Live miratoud.com" /></a>
  <a href="https://www.instagram.com/miratoud/"><img src="https://img.shields.io/badge/Instagram-@miratoud-E4405F?style=flat-square&logo=instagram&logoColor=white" alt="Instagram @miratoud" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-All%20Rights%20Reserved-1E293B?style=flat-square" alt="All Rights Reserved" /></a>
  <img src="https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.12" />
  <img src="https://img.shields.io/badge/Next.js-15%20FR%2FEN-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15 FR/EN" />
  <img src="https://img.shields.io/badge/FastAPI-Async%20Microservices-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Traefik-v3.8%20%2B%20Cloudflare-24A1C1?style=flat-square&logo=traefikproxy&logoColor=white" alt="Traefik v3 + Cloudflare" />
  <img src="https://img.shields.io/badge/DuckDB-OLAP%20140k%2B-FFF000?style=flat-square&logo=duckdb&logoColor=black" alt="DuckDB" />
  <img src="https://img.shields.io/badge/Supabase-Auth%20%26%20RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/ML-LightGBM%20%2B%20CatBoost%20SHAP-D97706?style=flat-square" alt="LightGBM + CatBoost SHAP" />
  <img src="https://img.shields.io/badge/RNCP37827-Niveau%206%20(21%2F21)-B45309?style=flat-square" alt="RNCP37827" />
</p>

---

## Qu'est-ce que Mir'at Oud ?

**Mir'at Oud** (*« Le Miroir du Oud »*, en arabe **مِرْآة العُود**) est une plateforme SaaS d'intelligence olfactive conçue pour répondre à deux besoins concrets des passionnés de parfumerie :

1. **Dénicher un dupe oriental réellement fidèle sans se fier uniquement au marketing** : face à l'essor des maisons orientales (*Lattafa, Armaf, Rasasi, Afnan, Al Haramain, Maison Alhambra, French Avenue, Arabian Oud, Swiss Arabian…*) et à la hausse des prix de la haute parfumerie de niche (*Creed, Initio, Parfums de Marly, Tom Ford, YSL…*), il est difficile d'identifier l'alternative la plus proche en composition olfactive et en concentration.
2. **Éviter l'achat à l'aveugle (*blind buy*)** : estimer scientifiquement la **tenue**, le **sillage**, la **saisonnalité** et le profil **Jour/Nuit** d'un parfum ou d'une formule personnalisée, en comprenant *quels ingrédients* expliquent le score.

### Fonctionnalités principales

| Module | Accès | Ce que fait l'application |
| :--- | :---: | :--- |
| **Explorateur Olfactif (`140 237` parfums)** | Public (`/explorer`) | Recherche instantanée avec autocomplétion tolérante aux abréviations (`YSL`, `PdM`, `MFK`, `BR540`), filtres par famille olfactive (5 familles), maisons orientales (`71` maisons, `7 887` parfums), concentration (`Extrait`, `EDP`, `EDT`, `Oil/Attar`…) et budget vérifié. |
| **Moteur de Dupes Orientaux IA (v4 Two-Stage)** | Public (`/parfum/[id]`) | Pour n'importe quel parfum de référence, met en avant le **Dupe Oriental Champion** puis les meilleures alternatives classées par score de ressemblance, notes/accords partagés, concentration et économie estimée (quand un prix e-commerce vérifié existe — zéro prix inventé). |
| **Studio Prédicteur de Performance & SHAP** | Protégé JWT (`/predicteur`) | Permet de tester un parfum existant ou de composer une pyramide sur mesure (Tête / Cœur / Fond, accords, concentration) pour prédire **tenue**, **sillage**, **saisonnalité** et **Jour/Nuit**, avec **explication exacte TreeSHAP** traduite en français lisible. |
| **Ma Garde-Robe Olfactive & RGPD** | Protégé RLS (`/garde-robe`) | Espace personnel privé isolé par **Row Level Security** (favoris, collection, paires de dupes comparées), **export JSON** en un clic (Art. 20 RGPD) et **suppression définitive du compte en cascade** (Art. 17 RGPD). |

> **Identité visuelle & Propriété Intellectuelle :** interface **Dark Mode Liquid Glass** (calligraphie dorée `Amiri`, titres `Cormorant Garamond`, corps `Jost`) reposant à 100 % sur des visuels propriétaires `.webp` (`5` flacons studio + `15` ingrédients détourés = `1,25 Mo`, **zéro image tierce scrappée**).

---

## Architecture du Projet

Mir'at Oud adopte une **architecture multiservices conteneurisée (Docker Compose)** qui sépare strictement **OLTP vs OLAP**, **Entraînement vs Inférence** et **Public vs Réseau Privé** :

```mermaid
flowchart LR
    User["Navigateur (FR / EN)\nObsidienne & Ivoire Liquid Glass"] --> CF["Cloudflare Edge (WAF · CDN · SSL Full Strict)"] --> GW["Traefik v3.8 API Gateway (:80/:443)\nACME DNS-01 • Rate Limiting • Headers OWASP"]

    GW -->|"/"| Web["services/web\nNext.js 15 App Router (:3000)\nSSR FR/EN + Middleware Auth"]
    GW -->|"/api/v1/perfumes,notes,houses,auth"| Cat["services/catalog-api\nFastAPI Async (:8001)\nRecherche 140k+ • Taxonomie"]
    GW -->|"/api/v1/dupes,predict,layering"| ML["services/ml-service\nFastAPI Inférence (:8002)\nTwo-Stage LTR • CatBoost SHAP • Layering NPMI"]

    Web <-->|"Auth SSR & Garde-Robe (RLS)"| Supa["Supabase (eu-west-3, Paris)\nAuth JWKS ES256 + Postgres OLTP"]
    ML -.->|"Vérification JWT ES256"| Supa
    Cat -.->|"Vérification JWT ES256"| Supa

    Cat <--> Redis["Redis 7.4 (:6379)\nCache LRU 128 Mo"]
    ML <--> Redis

    Cat -->|"Lecture seule (:ro)"| Duck[("DuckDB Gold OLAP\nmirat_oud.duckdb (136,8 Mo)\n6 tables • 4 vues • 0 PII")]
    ML -->|"Lecture seule (:ro)"| Duck
    ML -->|"Lecture seule (:ro)"| Models[("Artefacts ML\n.npz • .txt • .cbm")]

    Pipe["services/ml-pipeline (profile: ml)\nMédaillon 3 Briques • Contracts\nPSI/KS Drift • MLflow @champion"] -->|"Atomic Swap"| Duck
    Pipe -->|"Export modèles"| Models

    Prom["Prometheus (:9090)\nprofile: monitoring"] -.->|"Scrape /metrics (mirat-net)"| Cat
    Prom -.->|"Scrape /metrics (mirat-net)"| ML
    Graf["Grafana (:3001)\nDashboard 8 panneaux"] --> Prom
```

### Choix structurants d'architecture

- **Persistance Hybride OLTP + OLAP** *(voir [MCD & MLD complets](docs/DATA_MODELING_MCD_MLD.md))* :
  - **Supabase PostgreSQL (`eu-west-3`, Paris)** gère l'**OLTP** : authentification **JWKS ES256**, données personnelles (`profiles`, `saved_perfumes`, `saved_dupes`), **12 politiques RLS strictes**, migrations **SQL DDL versionnées** (`001`..`003`) et RPC RGPD `delete_my_account()`.
  - **DuckDB embarqué (`:ro`)** gère l'**OLAP** : requêtes analytiques en colonnes `< 15 ms` sur `140 237` parfums sans coût serveur cloud, mis à jour par ***Atomic Rebuild-and-Swap*** après validation de **20 Data Contracts** Pydantic.
- **Découplage Entraînement (`ml-pipeline`) vs Inférence (`ml-service`)** :
  - Le service de production `ml-service` est ultra-léger (**zéro `scikit-learn`**, **zéro `shap`**, **zéro `pickle` pour les modèles champions** : LightGBM Booster texte natif `reranker_model.txt` + CatBoost `.cbm` avec TreeSHAP natif), et la parité des features est vérifiée à chaque PR (`test_training_serving_parity.py`).
- **Sécurité & Observabilité intégrées** :
  - Reverse proxy **Traefik v3.8** derrière **Cloudflare WAF/CDN** (Let's Encrypt ACME DNS-01, rate limiting `30 req/s` catalogue et `10 req/s` ML, headers OWASP CSP/HSTS, UFW restreint aux IPs Cloudflare, Fail2ban + SSH clé Ed25519), ports internes liés exclusivement sur `127.0.0.1`, `/metrics` Prometheus isolés sur le réseau privé `mirat-net`, suivi en ligne du **Prediction Drift** (Grafana) et détection batch de **Data Drift** (**PSI + test KS**).

---

## Chiffres Clés & Résultats ML Vérifiés

| Axe | Indicateur mesuré |
| :--- | :--- |
| **Données (Médaillon 4 Briques + Pyrfume)** | **`140 237`** parfums • **`7 887`** orientaux (`71` maisons) • **`2 584`** notes • **`85`** concepts canoniques (`99,10 %` couverture) • **`85`** molécules PubChem+Pyrfume (`r = -0,4019`) • **`180`** paires curatées • **`683`** prix vérifiés |
| **Moteur Dupe IA v4.2 (`CatBoost_PairLogit`)** | Benchmark curaté *zero-touch* (`137` refs, **`overlap = 0`**) : **`P@1 = 41,61 %`** (**`×2,11`** vs Stage-1) • **`HitRate@10 = 67,88 %`** • **`HitRate@20 = 70,07 %`** • **`Graded NDCG@10 = 0,5087`** • latence Stage-2 **`0,83 ms`** • Exact TreeSHAP (`1,69e-14`) |
| **Prédicteur CatBoost v3.2 + Layering NPMI** | **#1 sur 6 familles** (`529` features) : Tenue **`R² = 0,5398`** (`Spearman = 0,7424`, **`60,73 %`** du Noise Ceiling) • Sillage **`R² = 0,4572`** • Saison Top-2 **`87,37 %`** • Jour/Nuit **`82,42 %`** • TreeSHAP exact (**`additivity = 0.0`**) • Layering `Smoothed_NPMI` **`ROC-AUC = 0,6971`** |
| **Qualité, Tests & CI/CD** | **`93/93`** tests `pytest` PASS • **`16/16`** Playwright E2E FR/EN • **`24/24`** Data Contracts PASS • **`15/15`** CI Quality Gates PASS • **`6`** jobs GitHub Actions CI + CD SSH Auto + Trivy + Dependabot |

---

## Portail de Documentation Technique

Toute la documentation technique détaillée (architecture, modélisation MCD/MLD, sources de données, méthodologie ML & 7 notebooks, Docker, MLOps, CI/CD et conformité RGPD) est disponible dans [`docs/`](./docs/) :

| Domaine | Document | Contenu détaillé |
| :--- | :--- | :--- |
| **Cadrage Produit** | [docs/PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md) | Problématique métier, personas, périmètre fonctionnel, charte Liquid Glass |
| **Architecture Globale** | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Schéma multiservices complet, flux réseau, ports, quotas RAM & justifications |
| **Bases de Données (MCD / MLD)** | [docs/DATA_MODELING_MCD_MLD.md](docs/DATA_MODELING_MCD_MLD.md) | **MCD global**, **MLD Supabase OLTP** (4 tables, 16 policies RLS), **MLD DuckDB Gold OLAP** (8 tables + 4 vues) & migrations |
| **Sources & Pipeline Médaillon** | [docs/DATA_SOURCES_AND_MEDALLION.md](docs/DATA_SOURCES_AND_MEDALLION.md) | 4 Briques + Pyrfume, manifestes SHA-256, règles Bronze → Silver → Gold, taxonomie 85 concepts (`99,10 %`) & prix IQR |
| **Machine Learning & Notebooks** | [docs/ML_METHODOLOGY_AND_NOTEBOOKS.md](docs/ML_METHODOLOGY_AND_NOTEBOOKS.md) | Protocole zéro-fuite, 5-Fold CV, baselines linéaires (`Ridge`/`LogReg`), TreeSHAP 3 moteurs, Noise Ceiling & guide des **7 notebooks** |
| **Docker & Optimisation** | [docs/DOCKER_DEPLOYMENT.md](docs/DOCKER_DEPLOYMENT.md) | Builds multi-stage ultra-légers (`uv` Debian glibc / `node:22-alpine`), non-root, profils Compose (`default`, `ml`, `monitoring`) |
| **MLOps & Monitoring** | [docs/MLOPS_MONITORING.md](docs/MLOPS_MONITORING.md) | Prometheus `/metrics` (30j), 4 alertes SLA, Grafana 8 panneaux, Data Contracts, Data Drift **PSI/KS**, **MLflow Registry `@champion`** |
| **CI/CD GitHub Actions** | [docs/CICD_PIPELINE.md](docs/CICD_PIPELINE.md) | Workflows CI (`ci.yml`), CD SSH Auto (`cd-release.yml`), double cron `data-refresh.yml`, Dependabot & `ci_quality_gate.py` |
| **Conformité RGPD** | [docs/RGPD_COMPLIANCE.md](docs/RGPD_COMPLIANCE.md) | Registre de traitement Art. 30, bases légales, Art. 7/13/15/17/20, procédures de rétention & politique de confidentialité |
| **Déploiement Prod OVH + Traefik** | [docs/DEPLOYMENT_OVH_TRAEFIK.md](docs/DEPLOYMENT_OVH_TRAEFIK.md) | Durcissement VPS OVH (SSH Ed25519, Fail2ban, UFW Cloudflare), Traefik v3.8 ACME DNS-01 & GHCR |

---

## Arborescence du Dépôt

```text
mirat-oud/
├── .github/
│   ├── workflows/
│   │   ├── ci.yml                     # CI 4 jobs (ML/Quality Gate, FastAPI matrix, Next.js, Docker Buildx)
│   │   └── cd-release.yml             # CD publication images multi-stage sur GHCR
│   └── dependabot.yml                 # Veille CVE hebdomadaire (pip, npm, docker, actions)
├── docs/                              # Documentation technique, MCD/MLD & infographies SVG
├── infra/
│   ├── traefik/dynamic/middlewares.yml # Traefik v3 Middlewares OWASP, Rate Limiting, Compression & 301
│   ├── vps/                           # Scripts durcissement VPS OVH (SSH, Fail2ban, UFW Cloudflare)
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
- [x] **Phase 6 — Production Live, SEO International & Bilingue FR/EN** (`https://miratoud.com` + `/en`, VPS OVH durci, Traefik v3 + Cloudflare DNS-01, pages SEO `/maisons/[slug]` & `/familles/[slug]`, Simulateur de Layering Oriental)

---

## Licence, Propriété Intellectuelle & Contact

- **Licence :** **Tous droits réservés (*Proprietary — Source-Available*)** — Copyright © 2026 **Amaury Rammanat** ([`LICENSE`](./LICENSE)).
  - Le code source est public à des fins de consultation, de démonstration et d'évaluation académique/jury (**RNCP37827 Niveau 6**).
  - Toute copie, redistribution ou exploitation commerciale sans autorisation écrite préalable est interdite. Les bibliothèques tierces et jeux de données ouverts (PubChem NIH, Frankfurter BCE, Scento CC BY 4.0) restent soumis à leurs licences respectives.
- **Site officiel :** [https://miratoud.com](https://miratoud.com)
- **Instagram :** [@miratoud](https://www.instagram.com/miratoud/)
- **Contact & Partenariats :** [contact@miratoud.com](mailto:contact@miratoud.com)
