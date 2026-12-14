# Guide Docker & Optimisation de Taille des Images — Mir'at Oud (مِرْآة العُود)

## 1. Architecture conteneurisée (`docker-compose.yml`)

| Service | Base Runtime | Profil | Exposition hôte | Optimisations & Rôle |
| :--- | :--- | :---: | :--- | :--- |
| `gateway` | `nginx:1.27-alpine` (~45 Mo) | `default` | `0.0.0.0:8080` | Reverse proxy unique, Gzip, `server_tokens off`, **rate limiting** (`30r/s` catalogue, `10r/s` ML, statut `429`), isolation `/metrics`, RAM `128M`. |
| `web` | `node:22-alpine` 3-stage standalone | `default` | `0.0.0.0:3000` | Next.js 15 + SSR, `output: "standalone"`, `devDependencies` purgées, `npm`/`corepack`/`yarn` supprimés du runtime (**~40 Mo économisés**), non-root `nextjs` (`uid 1001`), assets WebP (`1,25 Mo`), RAM `512M`. |
| `catalog-api` | `python:3.12-slim-bookworm` 2-stage (`uv`) | `default` | `127.0.0.1:8001` | FastAPI + DuckDB OLAP (`:ro`) + Auth JWKS + `/metrics`, zéro `pip`/cache/tests/stdlib inutile, non-root `appuser` (`uid 10001`), RAM `768M`. |
| `ml-service` | `python:3.12-slim-bookworm` 2-stage (`uv`) | `default` | `127.0.0.1:8002` | FastAPI + Similarité v3 + LightGBM Booster natif (`reranker_model.txt`) + CatBoost/TreeSHAP, **zéro `scikit-learn`**, **zéro `shap`**, **zéro `matplotlib`**, pruning non-runtime (**~200+ Mo économisés**), modèles montés `:ro`, RAM `1536M`. |
| `redis` | `redis:7.4-alpine` (~40 Mo) | `default` | `127.0.0.1:6379` | Cache distribué LRU (`128mb`, `allkeys-lru`), AOF activé, RAM `256M`. |
| `ml-pipeline` | `python:3.12-slim-bookworm` | `ml` | *(aucun)* | Batch offline Médaillon + entraînement + Drift + MLflow (`sqlite:////pipeline/mlflow.db`). Jamais démarré en prod temps réel. |
| `prometheus` | `prom/prometheus:v2.45.0` | `monitoring` | `127.0.0.1:9090` | Scrape `/metrics` sur le réseau privé `mirat-net` (rétention 15j) + 4 règles d'alerte SLA (`infra/prometheus/alerts.yml`), RAM `256M`. |
| `grafana` | `grafana/grafana-oss:10.0.3-ubuntu` | `monitoring` | `127.0.0.1:3001` | Dashboard pré-provisionné 8 panneaux (`mirat-oud-mlops.json`), mot de passe via `.env` (aucun secret codé en dur), RAM `256M`. |

## 2. Sécurité & Durcissement des Conteneurs
- **Utilisateurs non-root** : `appuser` (`uid 10001`) sur Python et `nextjs` (`uid 1001`) sur Node.js.
- **`no-new-privileges:true`** activé sur tous les conteneurs.
- **Isolation réseau des ports internes** : `catalog-api`, `ml-service`, `redis`, `prometheus` et `grafana` sont liés exclusivement sur **`127.0.0.1`** (jamais exposés sur `0.0.0.0`), et `/metrics` n'est jamais routé par Nginx.
- **Volumes en lecture seule (`:ro`)** : `gold/mirat_oud.duckdb`, `models/` et les fichiers de configuration Nginx/Prometheus/Grafana ne sont jamais embarqués dans les couches d'image.
- **Orchestration déterministe** : `HEALTHCHECK` intégré + `depends_on: condition: service_healthy`.
- **Résilience & Logs** : limites mémoire strictes (`deploy.resources.limits`) + rotation JSON (`max-size: 10m`, `max-file: 3`).

## 3. Commandes de Déploiement & Profils

```bash
# 0. Préparer les variables d'environnement (Supabase + Grafana admin password)
cp .env.example .env

# 1. Construire toutes les images multi-stage optimisées
DOCKER_BUILDKIT=1 docker compose build

# 2. Mesurer les tailles exactes des images construites
docker images --filter "reference=mirat-oud*" --format "table {{.Repository}}\t{{.Tag}}\t{{.Size}}"

# 3. Démarrer la stack applicative complète (Gateway :8080, Web :3000, APIs, Redis)
docker compose up -d

# 4. Démarrer avec la stack d'observabilité Prometheus (:9090) + Grafana (:3001)
docker compose --profile monitoring up -d

# 5. Exécuter un job batch ML (Médaillon, entraînement ou contrôle de drift)
docker compose --profile ml run --rm ml-pipeline python scripts/ci_quality_gate.py --with-artifacts

# 6. Vérifier la santé des conteneurs
docker compose ps
```
