# Architecture Multiservices & Production — Mir'at Oud (مِرْآة العُود)

## 1. Vue d'ensemble & Justification des choix d'architecture

**Mir'at Oud** ([`https://miratoud.com`](https://miratoud.com)) repose sur une **architecture multiservices conteneurisée (Docker Compose)** déployée en production sur un **VPS OVHcloud en Union Européenne (Ubuntu 26.04 LTS, Madrid — 4 vCores, 8 Go RAM, 75 Go NVMe)** derrière **Cloudflare (WAF · CDN · DNS · SSL `Full (strict)`)** et un reverse proxy **Traefik v3.8**.

### Pourquoi cette architecture plutôt qu'une autre ?
- **Contre un monolithe :** couplerait les dépendances ML lourdes (`CatBoost`, `LightGBM`, `SciPy`, `DuckDB`) au service catalogue et mélangerait données personnelles (PII) et catalogue public analytique.
- **Contre du 100 % Serverless (Lambda / Cloud Run cold) :** pénalisé par les *cold starts* au chargement de DuckDB (`138,42 Mo`) et des modèles ML en RAM ; sur un VPS dédié `8 Go`, les 3 moteurs IA restent chauds en mémoire (`< 20 ms` d'inférence CPU, coût fixe maîtrisé `10,19 € TTC/mois`, 0 GPU).
- **Contre Kubernetes en v1 :** sur-dimensionné pour un produit solo/early-stage (complexité opérationnelle inutile), tout en gardant des conteneurs multi-stage stateless prêts à migrer vers un orchestrateur distribué en v2.
- **Pourquoi Traefik v3.8 plutôt que Nginx en production :** découverte dynamique par labels Docker (`exposedByDefault=false`), génération et renouvellement automatiques des certificats **Let's Encrypt via défi ACME DNS-01 Cloudflare** (zéro script Certbot), middlewares OWASP/rate-limiting/compression déclaratifs (`infra/traefik/dynamic/middlewares.yml`), support natif des plages `forwardedHeaders.trustedIPs` Cloudflare, et exposition interne de métriques **Prometheus (`traefik:8082/metrics`)**.
- **Pourquoi Cloudflare + VPS OVH (UE) :** masquage de l'IP origine, protection anti-DDoS/WAF L7, CDN mondial HTTP/3 + Brotli pour les visiteurs **FR et EN**, et conformité RGPD UE (OVH Madrid + Supabase `eu-west-3` Paris).

---

## 2. Les 8 briques de l'architecture (`v1.3` Production Live)

![Infographie Architecture Globale en Production Live — Mir'at Oud v1.3](./assets/infographie_architecture_mirat_oud.svg)

1. **Edge & Protection (`Cloudflare` + `infra/vps/`)** — DNS mondial, proxy WAF/CDN, SSL `Full (strict)`, durcissement serveur Ubuntu 26.04 LTS : connexion **SSH clé Ed25519 uniquement** (`PermitRootLogin no`, `PasswordAuthentication no`), **Fail2ban** (`backend = systemd`, mode agressif sur `sshd`), pare-feu **UFW** restreignant les ports `80/443` aux **seules plages IPv4/IPv6 officielles Cloudflare** (`infra/vps/setup-ufw-cloudflare.sh`).
2. **Passerelle API (`Traefik v3.8.3` — `infra/traefik/dynamic/middlewares.yml`)** — Point d'entrée unique HTTPS (`:80 → :443` 301 + redirection canonique `www.miratoud.com → miratoud.com`), certificats Let's Encrypt ACME DNS-01 (`acme.json` `chmod 600`), en-têtes **OWASP** (`CSP`, `HSTS 1 an + preload`, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`), compression Gzip/Brotli, limite body `10 Mo`, **rate limiting différencié** (`30 req/s` catalogue, `10 req/s` ML, statut `429`), et isolation stricte de `/metrics`.
3. **Frontend International, SEO & Composants Modulaires (`services/web` — Next.js 15 App Router)** — React 19, TypeScript, Tailwind v4, **Dual-Theme Liquid Glass (*Obsidienne* & *Ivoire*) WCAG 2.1 AA**, **bilingue FR / EN (`next-intl` v4, `localePrefix: "as-needed"`)**, vitrine 2.5D + 26 ingrédients détourés `.webp`, **Pyramide Miroir 3 étages**, **Arbitrage Multi-Maisons** (`1 / maison` + tableau Container Queries), **Layering SSR pré-chargé**, bandeau **Tendances hebdomadaires**, **micro-feedback `👍/👎`** (`lib/feedback.ts`), pages SSR SEO `/maisons/[slug]` (`71` maisons) & `/familles/[slug]` (`5` familles), `FAQPage` + `safeJsonLd()` anti-XSS, sitemap bilingue (`generateSitemaps()`), architecture UI découpée en sous-composants DRY (PR `#107`), mentions légales LCEN `/mentions-legales`, et authentification SSR Supabase (`middleware.ts` + `/auth/callback` allowlist).
4. **Service Catalogue (`services/catalog-api` — FastAPI `:8001`)** — Asynchrone, interroge **DuckDB OLAP (`gold/mirat_oud.duckdb` monté `:ro`, `140,26 Mo`)** sur `140 237` parfums (`_SUMMARY_SELECT_COLS` DRY), `2 584` notes canoniques (**`85` concepts, `99,10 %`**), **`85` molécules PubChem NIH + Pyrfume GoodScents** (`/api/v1/notes/molecules`), **`160` maisons Scento** (`/api/v1/houses/metadata`), recherche tolérante aux abréviations (`YSL`, `PdM`, `MFK`), **tendances hebdomadaires anonymes (`GET /api/v1/perfumes/trending`, Redis `ZSET` anti-bot)**, cache Redis et métriques Prometheus `/metrics` (incluant `mirat_trending_events_total`).
5. **Service d'Inférence ML (`services/ml-service` — FastAPI `:8002`)** — Ultra-léger (0 `scikit-learn`, 0 `shap`, smoke-check build `import app.main`), sert **3 moteurs IA (v1.3)** :
   - **Moteur 1 — Affinité Orientale Two-Stage v4.2 + Pyramide Miroir** (Stage-1 Cosine CSR `85` concepts + Stage-2 **`CatBoost_PairLogit_FullHybrid`** natif `reranker_model.cbm`, **`0,83 ms`**, `P@1 = 41,61 %`, `Hit@20 = 70,07 %`, `NDCG@10 = 0,5087` Zero-Touch + calcul temps réel `pyramid_comparison` Tête/Cœur/Fond et `auto_fidelity_tier` en `4,15 ms` warm).
   - **Moteur 2 — Performance & Saisonnalité CatBoost v3.2 + Exact TreeSHAP** (**`529` features** dont 3 descripteurs physico-chimiques **PubChem NIH + Pyrfume** : $r = -0,4019$, monotonie Fond `208,6` > Cœur `167,8` > Tête `157,1 g/mol`), `POST /api/v1/predict/performance` protégé **JWT Supabase ES256/JWKS**.
   - **Moteur 3 — Simulateur de Layering Oriental (`layering_v1`)** : matrice `Smoothed_NPMI` (**`85` concepts** × `65` accords, `ROC-AUC = 0,6971`, `Top-1 = 35,87 %`, `affinity_matrix.json`, 0 pickle) + contrefactuel CatBoost/TreeSHAP (`POST /api/v1/layering/simulate` protégé JWT, `GET /api/v1/layering/suggest/{id}` `< 90 ms` intégré en SSR sur `/parfum/[id]`).
6. **Pipeline Data & MLOps (`services/ml-pipeline`, `--profile ml`)** — **Médaillon 4 Briques + Pyrfume Multi-Sources 2026** (`raw` → `bronze` → `silver` → `gold`), **24 Data Contracts**, détection de **Data Drift (PSI + KS-test + TVD)**, double cron `data-refresh.yml` (5 sources externes sans clé) et tracking/registry **MLflow (`@champion` v4)**.
7. **Cache & Persistance Hybride (`redis` + `Supabase eu-west-3`)** — Redis 7.4 LRU (`256mb` en prod) avec dégradation gracieuse + `ZSET` anonyme `mirat:trending:weekly:<YYYY-WW>` (`TTL 14j`, 0 PII) ; Supabase PostgreSQL (`eu-west-3`, Paris) pour l'**OLTP** (**`6` tables • `21` policies RLS** : `profiles`, `saved_perfumes`, `saved_dupes`, `saved_predictions`, `recommendation_feedback` & `recommendation_feedback_aggregates`, migrations `001..005.sql`, triggers `private.*`, RPC `delete_my_account()` et audits périodiques `rgpd_retention_audit.sql`).
8. **Observabilité (`infra/prometheus`, `infra/grafana`, `--profile monitoring`)** — Scrape interne sur `mirat-net` (`traefik:8082`, `catalog-api:8001`, `ml-service:8002`), 4 alertes SLA, dashboard Grafana 8 panneaux lié exclusivement à `127.0.0.1` (accès sécurisé par tunnel SSH).

```mermaid
flowchart LR
    Client["Navigateur (FR / EN)\nObsidienne & Ivoire WCAG AA"] --> CF["Cloudflare Edge\nWAF · CDN · SSL Full Strict"]
    CF -->|"Ports 80/443\n(UFW Cloudflare-only)"| Traefik["Traefik v3.8.3\nACME DNS-01 · OWASP · Rate Limit"]
    Traefik -->|"/"| Web["services/web (Next.js 15 :3000)\nSSR FR/EN + SEO + Middleware Auth"]
    Traefik -->|"/api/v1/perfumes,notes,houses,auth"| Catalog["catalog-api (FastAPI :8001)"]
    Traefik -->|"/api/v1/dupes,predict,layering"| ML["ml-service (FastAPI :8002)\nCatBoost PairLogit 0,83 ms + SHAP 529f + Layering"]
    Web <-->|"Auth JWT, Garde-Robe & Votes (6 tables / 21 RLS)"| Supabase["Supabase (eu-west-3, Paris)\nAuth JWKS ES256 + Postgres OLTP"]
    ML -.->|"Vérification JWKS ES256"| Supabase
    Catalog -.->|"Vérification JWKS ES256"| Supabase
    Catalog <--> Redis["Redis 7.4 (:6379)"]
    ML <--> Redis
    Catalog -->|"Lecture seule (:ro)"| DuckDB[("DuckDB Gold OLAP\n140 237 parfums · 140,26 Mo · 0 PII")]
    ML -->|"Lecture seule (:ro)"| DuckDB
    ML -->|"Lecture seule (:ro)"| Artifacts[("Modèles ML v4.2\n.cbm / .npz / .json")]
    Pipeline["ml-pipeline (profile: ml)\n5 sources auto + Medallion v3 + Drift + MLflow v4"] -->|"Atomic Swap & Export"| DuckDB
    Pipeline --> Artifacts
    Prom["Prometheus (127.0.0.1:9090)\nprofile: monitoring"] -.->|"Scrape /metrics (mirat-net)"| Traefik
    Prom -.->|"Scrape /metrics"| Catalog
    Prom -.->|"Scrape /metrics"| ML
    Grafana["Grafana (127.0.0.1:3001)\nAccès tunnel SSH uniquement"] --> Prom
```

---

## 3. Services, Ports & Quotas RAM (Dev vs Production VPS 8 Go)

| Service | Image / Technologie | Port interne | Exposition Dev | Exposition Prod (VPS OVH) | Plafond RAM Prod |
| --- | --- | :---: | --- | --- | :---: |
| `traefik` | `traefik:v3.8.3` | `80`, `443`, `8082` | `0.0.0.0:8080` | `80/443` (UFW Cloudflare-only) | `256M` |
| `web` | `mirat-oud-web:main` (Next.js 15) | `3000` | `0.0.0.0:3000` | Privé (`mirat-net` uniquement) | `768M` |
| `catalog-api` | `mirat-oud-catalog-api:main` | `8001` | `127.0.0.1:8001` | `127.0.0.1:8001` (smoke tests) | `1024M` |
| `ml-service` | `mirat-oud-ml-service:main` | `8002` | `127.0.0.1:8002` | `127.0.0.1:8002` (smoke tests) | `2048M` |
| `redis` | `redis:7.4-alpine` | `6379` | `127.0.0.1:6379` | Privé (`mirat-net` uniquement) | `384M` |
| `prometheus` | `prom/prometheus:v2.45.0` (`monitoring`) | `9090` | `127.0.0.1:9090` | `127.0.0.1:9090` (tunnel SSH) | `384M` |
| `grafana` | `grafana/grafana-oss:10.0.3` (`monitoring`) | `3000` | `127.0.0.1:3001` | `127.0.0.1:3001` (tunnel SSH) | `384M` |
| `ml-pipeline` | Python 3.12 (`--profile ml`) | — | Batch offline | Batch offline | — |

---

## 4. Architecture Médaillon v3 & Flux Data / MLOps (Infographie)

![Infographie Pipeline de Données Médaillon v3 et Évolution ML — Mir'at Oud](./assets/infographie_pipeline_data_ml.svg)

```text
services/ml-pipeline/data/
├── raw/        # Sources Kaggle + Pyrfume GoodScents (4 626) + Hugging Face Open Data (10ml, scento) + manifestes SHA-256
├── reference/  # Versionné Git : notes_taxonomy.json (85 v3), pubchem_note_molecules.json (85 PubChem + 75 Pyrfume), oriental_dupes_ground_truth.csv (180), fx_rates.json (Frankfurter BCE)
├── bronze/     # Ingestion Parquet typée + source_lineage (0 URL image tierce)
├── silver/     # Déduplication (69 919), 0-votes→NaN (26 777), canonisation 85 concepts (99,10 %), 71 maisons orientales, 683 prix vérifiés, 1 009 origines Scento
└── gold/       # 8 tables Parquet + mirat_oud.duckdb (140,26 Mo, 8 tables, 9 index, 4 vues — 24/24 Data Contracts — Atomic Rebuild-and-Swap)
```

1. **Ingestion Multi-Sources Automatisée (4 natures, 5 sources sans clé + Kaggle) :** `python services/ml-pipeline/scripts/ingest_sources.py --sources all` (planifiée en double cron dans `.github/workflows/data-refresh.yml`)
2. **Pipeline Médaillon v3 :** `python services/ml-pipeline/scripts/run_medallion.py`
3. **Orchestrateur MLOps v4.2 (3 systèmes ML + MLflow `v4`) :** `python services/ml-pipeline/scripts/run_ml_training.py`

---

## 5. Documentation complémentaire
- [Déploiement Production OVH VPS + Traefik v3 + Cloudflare](./DEPLOYMENT_OVH_TRAEFIK.md)
- [Modélisation des Données — MCD & MLD (Supabase OLTP & DuckDB OLAP)](./DATA_MODELING_MCD_MLD.md)
- [Sources de Données & Pipeline Médaillon 4 Briques + Pyrfume](./DATA_SOURCES_AND_MEDALLION.md)
- [Méthodologie Machine Learning & Guide des 7 Notebooks](./ML_METHODOLOGY_AND_NOTEBOOKS.md)
- [Déploiement Docker Optimisé](./DOCKER_DEPLOYMENT.md)
- [MLOps, Prometheus/Grafana & Détection de Drift](./MLOPS_MONITORING.md)
- [Pipelines CI/CD GitHub Actions & CD SSH](./CICD_PIPELINE.md)
- [Conformité RGPD](./RGPD_COMPLIANCE.md)
