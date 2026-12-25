# Trame & Plan Détaillé du Rapport de Certification (40 pages)
## Titre RNCP Niveau 6 — Développeur en Intelligence Artificielle (`RNCP37827`)
### Projet : **Mir'at Oud (مِرْآة العُود)** — *Plateforme d'Intelligence Olfactive & Parfumerie Orientale* ([`https://miratoud.com`](https://miratoud.com))

> **Objectif éditorial :** Ce plan est calibré pour un **dossier professionnel de 40 pages hors annexes** (police 10,5–11 pt, interligne 1,15, schémas vectoriels Mermaid/Excalidraw et tableaux synthétiques). Chaque section porte explicitement les tags **`[C1]` à `[C21]`** afin de faciliter la notation directe du jury sur sa grille officielle France Compétences.

---

## Budget de pages global (40 pages exactement)

| Partie | Titre | Pages | Poids | Blocs / Compétences |
| :--- | :--- | :---: | :---: | :--- |
| **Pages liminaires** | Couverture, Remerciements, Résumé exécutif, Sommaire, Glossaire | **p. 1 – 4** | 4 p. | Transverse |
| **Chapitre 1** | Contexte, Analyse du besoin, Veille & Cadrage Produit | **p. 5 – 9** | 5 p. | `C6`, `C14`, `C16` |
| **Chapitre 2** | Architecture Technique, Sécurité & Conformité RGPD | **p. 10 – 15** | 6 p. | `C4`, `C15` |
| **Chapitre 3** | Ingénierie des Données : Pipeline Médaillon & Entrepôt Hybride | **p. 16 – 21** | 6 p. | `C1`, `C2`, `C3`, `C4`, `C5` |
| **Chapitre 4** | Intelligence Artificielle : Benchmarks, Modèles ML v3/v4 & Explicabilité SHAP | **p. 22 – 28** | 7 p. | `C7`, `C8`, `C9`, `C12` |
| **Chapitre 5** | Développement Applicatif, UX Liquid Glass & Intégration IA | **p. 29 – 32** | 4 p. | `C10`, `C17` |
| **Chapitre 6** | Industrialisation, Docker, MLOps, CI/CD & Gestion des Incidents | **p. 33 – 38** | 6 p. | `C11`, `C13`, `C18`, `C19`, `C20`, `C21` |
| **Conclusion** | Bilan critique, Dette technique assumée, Perspectives v2 & Matrice RNCP | **p. 39 – 40** | 2 p. | Synthèse `C1–C21` |
| **Annexes** *(hors quota 40 p.)* | Extraits SQL RLS, JSON rapports ML, Captures CI/CD & Grafana, Matrice complète | **Ann. A–E** | *~8 p.* | Preuves d'audit |

---

## Découpage détaillé page par page

### Pages liminaires (p. 1 – 4)
- **p. 1 — Page de garde** : Logo médaillon doré **Mir'at Oud (مِرْآة العُود)**, titre complet de la certification (`RNCP37827` — Développeur en Intelligence Artificielle, Niveau 6), nom du candidat, session, organisme certificateur, lien dépôt GitHub.
- **p. 2 — Remerciements & Résumé exécutif (Abstract FR + EN)** : Synthèse humaine et chiffrée autour de la problématique directrice (*« Comment aider chacun à choisir, comprendre et associer un parfum oriental sans pouvoir le sentir — sans se faire piéger par le marketing, grâce à une IA qui explique vraiment ses choix ? »*) avec les indicateurs clés v1.1 en **production live sur `https://miratoud.com` (FR + EN)** : `140 237` parfums, précision au 1er résultat plus que doublée (`20,44 % → 41,61 %` soit `×2,04`), `R² = 0,5412` / `60,88 %` du Noise Ceiling en tenue avec PubChem & TreeSHAP exact, Simulateur de Layering `Smoothed_NPMI` Top-1 `2,0×` hasard, `93/93` tests Python + `16/16` tests Playwright E2E PASS, Traefik v3.8 + Cloudflare + CD SSH auto, RGPD complet.
- **p. 3 — Sommaire structuré & Table des figures / tableaux**.
- **p. 4 — Glossaire métier & technique** : *Dupe*, *Pyramide olfactive (Tête/Cœur/Fond)*, *Sillage*, *OLTP vs OLAP*, *Architecture Médaillon*, *Learning-to-Rank (LambdaRank)*, *NDCG@K / P@1*, *TreeSHAP*, *PSI / KS-Test*, *RLS / JWKS ES256*.

---

### Chapitre 1 — Contexte, Analyse du besoin, Veille & Gestion de projet `[C6, C14, C16]` (p. 5 – 9)

- **1.1 Contexte marché & Problématique humaine (p. 5)** `[C14]`
  - Boom mondial de la parfumerie orientale (`30–60 €`) face aux parfums de niche (`250–400 €`), et 3 vraies difficultés d'achat en ligne : (1) dupes biaisés sur *#PerfumeTok*, (2) risque du *blind buy* (tenue/sillage/saison), (3) pratique du *layering* oriental sans guide objectif.
  - **Problématique centrale :** *« Comment aider chacun à choisir, comprendre et associer un parfum oriental sans pouvoir le sentir — sans se faire piéger par le marketing, grâce à une IA qui explique vraiment ses choix ? »*
- **1.2 Expression du besoin, Personas & Spécifications fonctionnelles (p. 6)** `[C14]`
  - Personas cibles, User Stories priorisées (MoSCoW), parcours utilisateur en 6 écrans (`/`, `/explorer`, `/parfum/[id]`, `/predicteur`, `/garde-robe`, `/connexion`, `/confidentialite`).
  - Arbitrage produit **Option 2 (Freemium sécurisé)** : accès libre à la découverte catalogue & dupes pour le SEO/conversion, authentification JWT Supabase requise pour le studio de formulation IA (`/predicteur`, `POST /api/v1/predict/performance`) et la Garde-Robe personnelle (`/garde-robe`).
- **1.3 Veille technique, scientifique & réglementaire (p. 7 – 8)** `[C6]`
  - **Veille Data/ML** : pourquoi un moteur hybride *Two-Stage Retrieval + LambdaRank* surpasse le simple cosinus ; pourquoi *CatBoost Oblivious Trees* + *exact TreeSHAP* surpasse les boîtes noires non explicables.
  - **Veille Architecture** : DuckDB embarqué (OLAP) vs PostgreSQL/Supabase (OLTP).
  - **Veille Réglementaire & Éthique** : RGPD (Art. 6, 7, 15, 17, 20), AI Act (transparence et explicabilité des prédictions), Propriété Intellectuelle (refus strict de scrapper les photographies de flacons protégées des marques → création de 5 flacons studio `.webp` propriétaires).
  - **Veille sécurité continue** : `.github/dependabot.yml` (veille CVE hebdomadaire automatisée).
- **1.4 Organisation, Méthodologie Agile & GitFlow (p. 9)** `[C16]`
  - Découpage incrémental en **87 Pull Requests thématiques mergées (`#1` → `#87`)** sur `develop`, Branch Protection Rules (6 checks obligatoires), releases production **`v1.0` (`PR #79`)** et **`v1.1` (`PR #87`)**.
  - Diagramme chronologique des 6 phases (Socle → Data/ML 4 Briques & Layering → APIs/Supabase → Frontend Dual-Theme FR/EN & SEO → MLOps/CI/CD → Production Live VPS OVH + Traefik v3.8 + Cloudflare + CD SSH).

---

### Chapitre 2 — Architecture Technique, Sécurité & Conformité RGPD `[C4, C15]` (p. 10 – 15)

- **2.1 Architecture globale multiservices en production (p. 10 – 11)** `[C15]`
  - **Figure clé** : Schéma Mermaid complet (**Cloudflare Edge WAF/CDN → Traefik v3.8.3 ACME DNS-01 → Next.js 15 FR/EN `:3000` + `catalog-api` `:8001` + `ml-service` `:8002` + Redis `:6379` + DuckDB `:ro` + Supabase `eu-west-3` + Prometheus/Grafana sur VPS OVHcloud UE Madrid**).
  - Justification des choix : multiservices vs monolithe/Serverless/Kubernetes, **Traefik v3.8 vs Nginx** (découverte labels Docker, ACME DNS-01 natif, métriques Prometheus), **VPS OVH UE + Cloudflare Free** (`10,19 € TTC/mois`, 0 GPU, modèles chauds en RAM).
- **2.2 Justification architecturale : OLTP (Supabase Postgres) vs OLAP (DuckDB) (p. 12)** `[C4, C15]`
  - Tableau comparatif détaillé : charges d'écriture concurrentes vs analytique colonnes en lecture seule (`138,42 Mo` pour `140 237` parfums, `< 15 ms`, zéro coût serveur additionnel).
  - **Gestion des migrations devant le jury** :
    - Supabase (OLTP) : migrations **SQL DDL incrémentales** (`001`..`004.sql`) + procédures périodiques RGPD (`rgpd_retention_audit.sql`).
    - DuckDB (OLAP) : pattern ***Atomic Rebuild-and-Swap*** validé par **24 Data Contracts** avant permutation atomique.
- **2.3 Sécurité applicative & réseau (Defense in Depth) (p. 13 – 14)** `[C15]`
  - Authentification hybride : SSR Next.js (`supabase.auth.getUser()` dans `middleware.ts`), vérification backend **JWT asymétrique ES256/RS256 via JWKS** (`PyJWKClient`, validation stricte `aud`, `iss`, `exp`, rejet des sessions anonymes, rôles lus uniquement dans `app_metadata`).
  - **Durcissement réseau, VPS & API** : SSH clé Ed25519 uniquement (`PermitRootLogin no`, `PasswordAuthentication no`), Fail2ban agressif (`systemd` + `ufw`), pare-feu **UFW restreint aux IPs Cloudflare** (`80/443`), **Traefik v3.8** rate limiting (`30 req/s` catalogue, `10 req/s` ML, statut `429`), headers OWASP (CSP, HSTS 1 an + preload, `X-Frame-Options: DENY`), `forwardedHeaders.trustedIPs` Cloudflare, CORS strict, ports internes `127.0.0.1`, `/metrics` isolé sur `mirat-net`, guard open-redirect `sanitizeNextPath()`, et callback `/auth/callback` sécurisé via `x-forwarded-host/proto`.
  - Requêtes SQL 100 % paramétrées (`?`) + curseurs thread-safe.
- **2.4 Gouvernance des données, RGPD & Propriété Intellectuelle (p. 15)** `[C4]`
  - Hébergement UE : **Supabase `eu-west-3` (Paris)** + **VPS OVHcloud (Madrid, UE)** + **Cloudflare DPA** + messagerie pro `contact@miratoud.com` (OVH Zimbra France, SPF/DKIM/DMARC).
  - Mentions légales LCEN (`/mentions-legales`), licence propriétaire **Tous droits réservés (`© 2026 Amaury Rammanat`)** avec évaluation RNCP6 autorisée.
  - Tableau des bases légales, durées de conservation et droits exercés en self-service dans l'application :
    - **Art. 7** : case de consentement non pré-cochée + `consent_accepted_at` / `consent_version`.
    - **Art. 13** : page dédiée `/confidentialite` + `docs/RGPD_COMPLIANCE.md`.
    - **Art. 15 & 20** : export complet des données personnelles au format JSON en 1 clic dans `/garde-robe`.
    - **Art. 17** : suppression définitive avec double confirmation (`SUPPRIMER`) via RPC `public.delete_my_account()` (`SECURITY DEFINER SET search_path = ''`) et `ON DELETE CASCADE`.
    - **Minimisation & Privacy by Design** : 0 PII dans DuckDB (contrôlé à chaque run par `data_contracts.py`).

---

### Chapitre 3 — Ingénierie des Données : Pipeline Médaillon & API Catalogue `[C1, C2, C3, C4, C5]` (p. 16 – 21)

- **3.1 Stratégie « 4 Briques Multi-Sources 2026 » & Ingestion automatisée (p. 16)** `[C1]`
  - Brique 1 : Socle `ledecanteur/fragrantica-perfumes` complété par gap-fill `olgagmiufana1/fragrantica-com-fragrance-dataset` (`69 946` IDs uniques).
  - Brique 2 : Dataset e-commerce 2024 (`kanchana1990/perfume-e-commerce-dataset-2024`) + `fx_rates.json`.
  - Brique 3 : Référentiels maison (`notes_taxonomy.json` — 45 concepts canoniques FR/EN/volatilité/orbes/assets ; `oriental_dupes_ground_truth.csv` — 180 paires expertes).
  - Manifestes SHA-256 (`ingest_raw.py`, `ingest_sources.py`).
- **3.2 Transformation Médaillon : Bronze → Silver → Gold (p. 17 – 18)** `[C2, C3]`
  - **Bronze** (`build_bronze.py`) : ingestion Parquet typée + traçabilité `source_lineage`.
  - **Silver** (`build_silver.py`, `taxonomy.py`, `price_matcher.py`) : normalisation Unicode/accents, détection des 71 maisons orientales, classification en 5 familles olfactives, extraction de la concentration (`extrait`, `edp`, `edt`, `oil_attar`, `elixir`…), canonisation des notes (`93,68 %` de couverture des mentions avec gardes d'exclusion *Rose vs Tuberose vs Rosemary*), et appariement prix ultra-conservateur (rejet contrefaçons/décants/coffrets/outliers IQR → **464 prix vérifiés**, zéro prix fabriqué).
  - **Gold** (`build_gold.py`) : matérialisation des **6 tables** (`catalog_perfumes`: `140 237`, `similarity_corpus`: `137 682`, `ml_performance_dataset`: `78 286`, `dupe_eval_ground_truth`: `9 562`, `dupe_curated_ground_truth`: `180`, `notes_catalog`: `2 584`) et **4 vues analytiques SQL**.
- **3.3 Contrats de données & Qualité automatisée (p. 19)** `[C2, C3, C4]`
  - Présentation des **24 assertions Pydantic** de `data_contracts.py` (schéma, volume, unicité PK, bornes métier, simplexe saisonnalité, intégrité FK 100 % sur les paires curatées, tables PubChem & Scento, conformité 0 PII / 0 image scrappée) → **24/24 PASS**.
- **3.4 API REST de mise à disposition : `catalog-api` (p. 20 – 21)** `[C5]`
  - Architecture FastAPI asynchrone (DI, Pydantic v2, `DuckDBCatalogRepository` thread-safe, `RedisCache` avec dégradation gracieuse).
  - Tableau des endpoints (`/api/v1/perfumes/search`, `/featured`, `/families`, `/{id}`, `/{id}/dupes`, `/api/v1/notes`, `/api/v1/houses/oriental`, `/api/v1/auth/me`, `/health`, `/metrics`).
  - Zoom sur le moteur de recherche tolérant aux abréviations (`YSL` → `Yves Saint Laurent`, `PdM` → `Parfums de Marly`, `BR540` → `Baccarat Rouge 540`).

---

### Chapitre 4 — Intelligence Artificielle : Benchmarks, Modèles ML & Explicabilité `[C7, C8, C9, C12]` (p. 22 – 28)

- **4.1 Formulation des deux problèmes ML & Protocole Zéro-Fuite (p. 22)** `[C7, C8]`
  - Problème A : Recommandation & Ranking de dupes orientaux (**Two-Stage Retrieval + Learning-to-Rank**).
  - Problème B : Prédiction multi-cibles de performance (Tenue `1..5`, Sillage `1..4`, Profil saisonnier + Jour/Nuit) avec explicabilité locale exacte.
  - **Audit Zéro-Fuite** : exclusion stricte des `137` références curatées du train/val (`overlap = 0`), GroupSplit par référence (`3 808` train / `761` val / `509` test interne), aucune statistique de votes communautaires en feature, nettoyage TF-IDF retirant marque/nom/année/parfumeur des descriptions.
- **4.2 Modèle 1 — Moteur de Dupes Orientaux Two-Stage (v3 → v4) (p. 23 – 24)** `[C7, C8]`
  - **Stage 1 (Retrieval CSR < 5 ms)** : grid search sur 12 configurations ; gagnant `v3_raw25_canon30_acc45_no_idf` (3 301 dimensions : notes brutes 25 %, notes canoniques 30 %, accords 45 %, pondération pyramide Fond 0,50 > Cœur 0,35 > Tête 0,15) → `Curated HR@10 = 56,93 %`, `NDCG@10 = 0,3309`, plafond de rappel Top-60 = `69,34 %`.
  - **Stage 2 (Learning-to-Rank, 24 features hybrides)** : benchmark de 7 modèles (LightGBM LambdaRank, CatBoost PairLogit, LogisticRegression…).
  - **Tableau de résultats Champion (`LightGBM_LambdaRank_FullHybrid`, `reranker_model.txt`, `1,83 ms`)** :

| Benchmark | Métrique | Stage-1 v3.1 | Stage-2 v4.1 (Champion) | Progression |
| :--- | :--- | :---: | :---: | :---: |
| Test Interne Hold-Out (`509` refs) | `NDCG@10` | `0,2575` | **`0,3530`** | **+37,1 %** |
| Test Interne Hold-Out (`509` refs) | `Precision@1` | `21,41 %` | **`32,22 %`** | **+50,5 %** |
| Curated Zero-Touch (`137` refs) | **`Precision@1`** | `20,44 %` | **`41,61 %`** | **`×2,04` (+21,2 pts)** |
| Curated Zero-Touch (`137` refs) | **`HitRate@10`** | `57,66 %` | **`67,15 %`** | **+9,5 pts** |
| Curated Zero-Touch (`137` refs) | **`Graded NDCG@10`** | `0,3336` | **`0,5068`** | **+51,9 %** |

  - Exemples qualitatifs *zero-touch* Top-1 exacts : *Creed Aventus → Armaf CDNIM*, *PdM Althaïr → French Avenue Liquid Brun*, *Initio Oud for Greatness → Lattafa Oud for Glory*, *Giardini di Toscana Bianco Latte → Lattafa Eclaire*, *PdM Layton → Al Haramain Détour Noir*.
- **4.3 Modèle 2 — Prédiction Tenue, Sillage & Saisonnalité + Benchmark 6 Familles (p. 25 – 26)** `[C7, C8]`
  - Feature engineering (486 features) incluant la **volatilité physique moyenne** (`mean_note_volatility`, corrélation $r = -0,3493$ avec la tenue) et la **concentration** (`Extrait > EDP > EDT > Mist`).
  - **Tableau benchmark 6 familles (`benchmark_models.py`, test `5 773` / `6 064` parfums)** : CatBoost #1 > LightGBM #2 > Ridge #3 > HistGB #4 > RandomForest #5 > DummyMean #6 sur les deux cibles (`Longevity R² = 0,5396`, `RMSE = 0,3611`, `Spearman = 0,7417` ; `Sillage R² = 0,4571`, `RMSE = 0,2934`, `Spearman = 0,6870` ; `Saisonnalité Top-1 = 58,15 %`, `Top-2 = 86,92 %`, `Jour/Nuit = 82,40 %`).
  - **Analyse du Noise Ceiling** : variance d'échantillonnage des votes humains → plafond théorique `R² = 0,8889` (tenue) et `0,8529` (sillage) → CatBoost capture **60,7 % et 53,6 % du signal théoriquement prédictible**.
- **4.4 Explicabilité exacte TreeSHAP & API d'inférence `ml-service` (p. 27)** `[C8, C9]`
  - Additivité exacte (`max_error = 0.0`), Top drivers globaux (`brand_grouped`, `mean_note_volatility`, `concentration_type`, `accord:amber`, `canon:oud`, `canon:vanilla`) et explications locales traduites en français pour l'utilisateur final.
  - Exposition via `ml-service` (`:8002`) : architecture découplée sans `scikit-learn`, sérialisation native (`reranker_model.txt`, `*.cbm`), protection JWT sur `POST /api/v1/predict/performance`.
- **4.5 Tests automatisés des modèles & Parité Training-Serving (p. 28)** `[C12]`
  - Présentation des 5 suites `pytest` ML (`test_medallion_pipeline`, `test_taxonomy_and_pricing`, `test_ml_models`, `test_reranker`, `test_training_serving_parity`) + tests d'intégration `test_ml_service.py` (cohérence physique Oud vs Citrus, filtres concentration, JWT `401`).

---

### Chapitre 5 — Développement Applicatif & Intégration IA `[C10, C17]` (p. 29 – 32)

- **5.1 Identité visuelle, UX Dual-Theme Liquid Glass & Internationalisation FR/EN (p. 29)** `[C17]`
  - Double thème **Obsidienne (Dark)** & **Ivoire (Light)** conforme **WCAG 2.1 AA / RGAA 4.1**, calligraphie arabe dorée `Amiri`, titres `Cormorant Garamond`, corps `Jost`, assets `.webp` propriétaires (`1,25 Mo`), wording **100 % Brand-Safe** (zéro jargon ML ni terme sensible).
  - **Bilingue FR / EN (`next-intl` v4, `localePrefix: "as-needed"`)** : `/` en français, `/en/...` en anglais, switcher Liquid Glass `FR | EN`, données natives anglaises DuckDB côté EN, balises `hreflang` (`fr`, `en`, `x-default`).
- **5.2 Architecture Frontend Next.js 15 App Router, SEO Technique & Intégration APIs (p. 30)** `[C10, C17]`
  - Pages SEO SSR `/maisons/[slug]` (`71` maisons) et `/familles/[slug]` (`5` familles) avec contenu éditorial, FAQ + JSON-LD (`Product`, `WebSite`, `Organization`, `FAQPage`, `BreadcrumbList`), sitemap bilingue évolutif (`generateSitemaps()`), footer `Contact` (`contact@miratoud.com`) + `@miratoud` (`sameAs`), middleware Auth SSR + callback `/auth/callback` compatible reverse proxy.
- **5.3 Parcours écrans clés (captures commentées) (p. 31 – 32)** `[C10, C17]`
  - Capture 1 : Landing Page & Barre de navigation Liquid Glass pleine largeur.
  - Capture 2 : Explorateur `140k+` avec autocomplétion instantanée et filtres orientaux/concentration.
  - Capture 3 : Fiche parfum `/parfum/[id]` (Champion Dupe mis en avant, pyramide olfactive, économie estimée, SHAP).
  - Capture 4 : Studio Prédicteur IA `/predicteur` & Garde-Robe RLS `/garde-robe` (avec Export JSON & Suppression compte RGPD).

---

### Chapitre 6 — Industrialisation, Docker, MLOps, CI/CD & Incidents `[C11, C13, C18, C19, C20, C21]` (p. 33 – 38)

- **6.1 Conteneurisation Docker multi-stage, Traefik v3.8 & Durcissement VPS OVH (p. 33)** `[C19]`
  - Stratégie 2-stage Python (`uv` → `python:3.12-slim-bookworm` avec pruning sûr + smoke-check `import app.main` sur `ml-service`) + 3-stage Next.js (`node:22-alpine` standalone), `docker-compose.prod.yml` sur VPS OVHcloud UE (`8 Go` RAM), Traefik v3.8.3 ACME DNS-01 Cloudflare, volumes `:ro`, non-root, `HEALTHCHECK`, `infra/vps/bootstrap-vps.sh`.
- **6.2 Observabilité Prometheus/Grafana & Détection de Data Drift (p. 34 – 35)** `[C11, C20]`
  - Endpoints `/metrics` isolés sur `mirat-net` (`traefik:8082`, `catalog-api:8001`, `ml-service:8002`) : métriques HTTP, taux cache Redis, latences ML P50/P95, **Prediction Drift en ligne**.
  - 4 règles d'alerte Prometheus + dashboard Grafana 8 panneaux en production (lié à `127.0.0.1`, accès exclusif par tunnel SSH).
  - Monitoring **Data Drift offline** (`detect_drift.py`) : **PSI** + **KS-test** + **TVD** + stress-test `--simulate-drift`.
- **6.3 Tracking & Model Registry MLflow + Double Cron Data (p. 36)** `[C13]`
  - `track_mlflow.py` sur backend SQLite (`4` expériences, `36` runs, `4` modèles `@champion`) + orchestrateur 7 étapes `run_ml_training.py` + double cron `data-refresh.yml` (hebdo + mensuel + PR automatique).
- **6.4 Pipelines CI/CD GitHub Actions, Playwright E2E & Déploiement Continu SSH (p. 37)** `[C18, C19]`
  - **6 jobs CI obligatoires** (`.github/workflows/ci.yml`, Branch Protection) : `ruff`, `ci_quality_gate.py`, `pytest --cov`, `pip-audit`, `npm audit`, **Playwright E2E Desktop & Mobile (`16/16` PASS)**, validation `docker-compose` dev/prod & YAML Traefik.
  - **CD complet (`cd-release.yml`)** : **Trivy CRITICAL bloquant (`v0.36.0`)** → **GHCR** → **déploiement SSH automatique (`appleboy/ssh-action@v1.2.5`)** sur VPS OVH avec smoke tests FR/EN/APIs, **rollback automatique `:rollback`** et `docker image prune` 7j.
- **6.5 Journal d'incidents techniques & Résolution à la racine (p. 38)** `[C21]`
  - Tableau structuré *(Symptôme → Cause racine → Correctif → Garde-fou)* des **11 incidents réels résolus** (7 pré-prod + **4 incidents live de production** : tag Trivy `0.30.0 → v0.36.0`, pruning `numpy.testing`/`numpy.f2py` + smoke-check `import app.main`, `traefik:v3.3 → v3.8.3` sur Docker Engine 29+, et redirection Safari `0.0.0.0:3000` sur `/auth/callback` résolue via `x-forwarded-host/proto` + fallback PKCE `?confirmed=1`).

---

### Conclusion — Bilan Production Live, Vision B2B & Perspectives v2 (p. 39 – 40)
- **p. 39 — Bilan technique, maturité ML & Stratégie Produit / B2B** :
  - Ce qui tourne en **production live** aujourd'hui sur **`https://miratoud.com`** (FR/EN, `140k+` parfums, `93/93` tests Python + `16/16` Playwright E2E, CD SSH auto, RGPD complet, `contact@miratoud.com`).
  - Dette technique assumée (découpage React, package `mirat-common`, migration `.joblib` → JSON/NPZ signés) et **feuille de route V2/B2B** (`docs/VISION_PRODUIT_B2B_ET_DATA_ROADMAP.md` : feedback `👍/👎`, combos cachés Garde-Robe, Quiz Olfactif, Widget Sommelier IA B2B + flux catalogue partenaires, Concept Lab R&D IFRA/PubChem).
- **p. 40 — Tableau récapitulatif final de la Matrice des 21 Compétences (`C1 → C21`)** (renvoyant vers `docs/RNCP6_COMPETENCES_MATRIX.md` en Annexe A).

---

## Liste des Annexes recommandées (hors quota 40 pages)
- **Annexe A** : Matrice complète des 21 compétences (`docs/RNCP6_COMPETENCES_MATRIX.md`).
- **Annexe B** : Migrations SQL Supabase & politiques RLS (`001`..`003.sql`) + Registre RGPD (`docs/RGPD_COMPLIANCE.md`).
- **Annexe C** : Extraits des rapports JSON d'évaluation ML (`reranker_eval_report.json`, `model_benchmark_report.json`, `data_contract_report.json`).
- **Annexe D** : Captures GitHub Actions (4 jobs CI au vert), Dashboard Grafana & MLflow Registry.
- **Annexe E** : Guide d'installation & commandes reproductibles (`docs/DOCKER_DEPLOYMENT.md`, `docs/MLOPS_MONITORING.md`, `docs/CICD_PIPELINE.md`).
