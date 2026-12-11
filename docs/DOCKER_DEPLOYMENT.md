# Guide Docker & Optimisation de Taille des Images — Mir'at Oud (مِرْآة العُود)

## 1. Architecture conteneurisée (`docker-compose.yml`)

| Service | Base Runtime | Rôle | Optimisations appliquées |
|---|---|---|---|
| `gateway` | `nginx:1.27-alpine` (~45 MB) | Reverse proxy unique (`:8080`), compression Gzip, en-têtes sécurité | Image Alpine officielle, config montée `:ro`, limite RAM `128M` |
| `web` | `node:22-alpine` 3-stage standalone | Frontend Next.js 15 + SSR | `output: "standalone"`, `devDependencies` purgées, `npm`/`corepack` supprimés du runtime (**~40 MB économisés**), utilisateur non-root `nextjs` (`uid 1001`), assets WebP (`1.3 MB` total) |
| `catalog-api` | `python:3.12-slim-bookworm` 2-stage (`uv` builder) | FastAPI + DuckDB OLAP (`read_only=True`) + Auth JWT | Multi-stage `uv`, zéro `pip`/cache/tests/stdlib inutile (`ensurepip`, `idlelib`, docs), utilisateur non-root `appuser` (`uid 10001`), données montées `:ro` |
| `ml-service` | `python:3.12-slim-bookworm` 2-stage (`uv` builder) | FastAPI + Similarité v3 + Re-ranker LightGBM Booster natif + CatBoost/TreeSHAP | **Zéro `scikit-learn`**, **zéro `shap`** (TreeSHAP natif CatBoost), **zéro `matplotlib`/`seaborn`**, purge des sous-arbres non-runtime (`tests/`, `widget/`, `f2py/`, `datasets/`, `*.a`, `*.h`, `*.pyc`) (**~200+ MB économisés**), modèles montés `:ro` |
| `redis` | `redis:7.4-alpine` (~40 MB) | Cache distribué LRU (`128 MB` max) | Image Alpine, politique `--maxmemory-policy allkeys-lru` |
| `ml-pipeline` | `python:3.12-slim-bookworm` (`profile: ml`) | Exécution batch offline Médaillon + entraînement | Isolé via `--profile ml`, jamais démarré en production temps réel |

## 2. Sécurité des conteneurs (RNCP 6)
- Tous les services applicatifs tournent en **utilisateur non-root** (`uid 10001` Python, `uid 1001` Node.js).
- `no-new-privileges:true` activé sur tous les conteneurs.
- Volumes de données (`gold/mirat_oud.duckdb`) et modèles (`models/`) montés en **lecture seule (`:ro`)** — jamais embarqués dans les couches Docker.
- `HEALTHCHECK` intégré sur chaque service + orchestration stricte `depends_on: condition: service_healthy`.
- Rotation automatique des logs JSON (`max-size: 10m`, `max-file: 3`) et plafonds mémoire (`deploy.resources.limits`).

## 3. Commandes de déploiement & mesure de taille

```bash
# 1. Construire toutes les images optimisées (avec BuildKit)
DOCKER_BUILDKIT=1 docker compose build

# 2. Mesurer les tailles exactes des images construites
docker images --filter "reference=mirat-oud*" --format "table {{.Repository}}\t{{.Tag}}\t{{.Size}}"

# 3. Démarrer la stack complète (Gateway :8080, Web :3000, Catalog :8001, ML :8002, Redis)
docker compose up -d

# 4. Vérifier l'état de santé de chaque conteneur
docker compose ps
```
