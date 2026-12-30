# MLOps, Observabilité & Détection de Drift — Mir'at Oud (مِرْآة العُود)

Ce document décrit la chaîne **MLOps** complète mise en place sur **Mir'at Oud** (RNCP 37827 — Blocs 3, 4 & 5) : observabilité temps réel (Prometheus + Grafana), contrats de données automatisés, détection statistique de Data Drift (PSI + KS-test), et suivi d'expériences + Model Registry MLflow.

---

## 1. Architecture d'observabilité (Prometheus & Grafana)

Les deux microservices Python exposent un endpoint standard `/metrics` au format OpenMetrics / Prometheus (`prometheus-client`) :

| Service | Endpoint interne | Métriques clés exposées |
| :--- | :--- | :--- |
| **`catalog-api`** (`:8001`) | `GET /metrics` | `mirat_http_requests_total`, `mirat_http_request_duration_seconds`, `mirat_http_requests_in_progress`, `mirat_cache_events_total{result="hit\|miss"}`, `mirat_trending_events_total{event="recorded\|bot_skipped\|error"}`, `mirat_service_ready{component="duckdb\|redis"}`, `mirat_catalog_perfumes_total` |
| **`ml-service`** (`:8002`) | `GET /metrics` | Mêmes métriques HTTP/cache + `mirat_ml_inference_duration_seconds{model,stage}`, `mirat_ml_predictions_total{model,cached,status}`, `mirat_service_ready{component="similarity_v3\|reranker_v4\|performance_catboost_v3\|layering_v1"}`, **`mirat_ml_dupe_top1_similarity_score`**, **`mirat_ml_predicted_longevity_score`**, **`mirat_ml_predicted_sillage_score`** |

### Sécurité & contrôle de cardinalité
- **Réseau privé uniquement** : `/metrics` est volontairement **absent** des routes publiques **Traefik v3.8.3** (`docker-compose.prod.yml`). Seul Prometheus scrape les services (`catalog-api:8001`, `ml-service:8002`, `traefik:8082`) sur le bridge interne `mirat-net` (rétention `30 j` en production).
- **Faible cardinalité** : le middleware normalise chaque label `route` via le template FastAPI (ex. `/api/v1/dupes/{perfume_id}`) pour éviter toute explosion de séries temporelles par `perfume_id`.
- **Suivi du Prediction Drift en ligne** : les histogrammes des scores prédits (similarité Top-1, longévité, sillage) permettent de détecter une dérive des sorties modèles en temps réel dans Grafana.

### Démarrer la stack Monitoring (profil Docker optionnel)

```bash
docker compose --profile monitoring up -d
# Prometheus : http://localhost:9090
# Grafana    : http://localhost:3001 (dashboard pré-provisionné "Mir'at Oud — API & MLOps Observability")
```

Fichiers d'infrastructure associés :
- `infra/prometheus/prometheus.yml` (scrape 15s de `catalog-api` & `ml-service`)
- `infra/prometheus/alerts.yml` (alertes SLA : service down, taux 5xx > 5%, latence P95 inférence ML > 500ms, artefact ML non prêt)
- `infra/grafana/provisioning/` & `infra/grafana/dashboards/mirat-oud-mlops.json`

---

## 2. Contrats de données Gold (`data_contracts.py`)

Avant chaque déploiement ou entraînement, `services/ml-pipeline/scripts/data_contracts.py` exécute **24 assertions Pydantic** sur l'entrepôt analytique DuckDB (`gold.*`) :
1. **Schéma** : présence des **8 tables Gold** et **4 vues analytiques**.
2. **Conformité PI & RGPD** : vérification qu'aucune colonne d'image tierce scrappée (`image_url`, `bottle_image`, ...) ni aucune donnée personnelle (`email`, `ip_address`, ...) n'existe dans DuckDB.
3. **Volumétrie** : seuils planchers (`catalog_perfumes >= 100k`, `ml_performance_dataset >= 50k`, `dupe_curated_ground_truth >= 150`, maisons orientales `>= 5 000`).
4. **Unicité & intégrité référentielle** : clés primaires uniques et non-nulles ; 100 % des paires curatées résolues dans `gold.catalog_perfumes` avec `dupe_is_oriental = TRUE`.
5. **Bornes métier** : `longevity_score ∈ [1, 5]`, `sillage_score ∈ [1, 4]`, `rating_score ∈ [0, 5]`, `price_per_100ml_eur ∈ [5, 1500]`, enums stricts (`olfactory_family`, `concentration_type`, `price_confidence`), somme saisonnalité `= 1.0 ± 0.05`.

```bash
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/data_contracts.py --strict
```

---

## 3. Détection automatisée de Data Drift (`detect_drift.py`)

`services/ml-pipeline/scripts/detect_drift.py` compare un profil de référence figé (`models/monitoring/reference_profile.json`) aux données courantes (DuckDB Gold ou lot Parquet entrant) sur **14 variables** (8 numériques + 6 catégorielles) :

- **PSI (Population Stability Index)** avec lissage Laplace ($\epsilon = 10^{-6}$) :
  - `PSI < 0.10` → **`OK`** (distribution stable)
  - `0.10 <= PSI < 0.25` → **`WARNING`** (surveillance renforcée)
  - `PSI >= 0.25` → **`DRIFT_DETECTED`** (**ré-entraînement recommandé**, exit code `2` avec `--fail-on-drift`)
- **Test de Kolmogorov–Smirnov à 2 échantillons (`scipy.stats.ks_2samp`)** sur les variables numériques (seuil $\alpha = 0.01$ combiné à une taille d'effet minimale $D \ge 0.08$ pour éviter les faux positifs dus aux grands effectifs $N > 140\,000$).
- **TVD (Total Variation Distance)** et détection de catégories inédites (`unseen_categories`) sur les variables catégorielles.

```bash
# Figer la baseline après un entraînement validé
python services/ml-pipeline/scripts/detect_drift.py --build-reference --check

# Simuler un lot dérivé (vague d'Extraits Orientaux récents) pour tester l'alerte
python services/ml-pipeline/scripts/detect_drift.py --check --simulate-drift
```

---

## 4. Tracking d'expériences & Model Registry MLflow (`track_mlflow.py`)

`services/ml-pipeline/scripts/track_mlflow.py` synchronise l'ensemble des expériences et artefacts vers un backend **MLflow SQLite** (`sqlite:///services/ml-pipeline/mlflow.db`) :

| Expérience MLflow | Runs logués | Modèle enregistré (`@champion`) |
| :--- | :---: | :--- |
| `mirat-oud-similarity-v3` | 12 configs (v2 vs v3) | *(index Stage-1 `v3_raw25_canon30_acc45_no_idf`)* |
| `mirat-oud-dupe-reranker-v4` | 8 modèles (Baseline + 7 LTR) | `mirat_oud_dupe_reranker@champion` (`v4`, `CatBoost_PairLogit_FullHybrid`, `reranker_model.cbm`, `0,83 ms`) |
| `mirat-oud-performance-benchmark-v3` | 15 runs (6 familles × 2 cibles + 3 prod CatBoost) | `mirat_oud_longevity_catboost@champion`, `mirat_oud_sillage_catboost@champion`, `mirat_oud_seasonality_catboost@champion` |
| `mirat-oud-data-quality-monitoring` | Contrats Gold + rapport PSI/KS | *(artefacts JSON auditables)* |

```bash
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/track_mlflow.py
```

### Politique de ré-entraînement (Retrain Playbook)
1. Exécuter `data_contracts.py --strict` → bloque le pipeline si une règle de schéma/bornes/RGPD échoue.
2. Exécuter `detect_drift.py --check --fail-on-drift` → si `DRIFT_DETECTED` (`PSI >= 0.25`), déclencher `run_medallion.py` puis `run_ml_training.py` + `train_reranker.py`.
3. Comparer le nouveau Challenger au Champion actif sur les jeux de test zéro-fuite (`internal_test` + `external_curated_zero_touch`).
4. Promouvoir l'alias `@champion` dans le Model Registry MLflow via `track_mlflow.py` uniquement si le Challenger améliore les métriques clés sans régression de latence ni violation d'additivité SHAP.
