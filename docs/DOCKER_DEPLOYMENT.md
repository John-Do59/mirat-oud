# Guide Docker, Traefik v3 & Optimisation des Images — Mir'at Oud (مِرْآة العُود)

## 1. Architecture conteneurisée (`docker-compose.yml` dev & `docker-compose.prod.yml` prod)

| Service | Base Runtime | Profil | Exposition Prod (OVH VPS) | Optimisations & Rôle |
| :--- | :--- | :---: | :--- | :--- |
| `traefik` | `traefik:v3.8.3` *(compatible Docker Engine 29+ API >= 1.40)* | `default` | `80/443` (UFW Cloudflare-only) | Reverse proxy dynamique par labels, ACME DNS-01 Let's Encrypt Cloudflare (`acme.json` `600`), middlewares OWASP/rate-limit/compression (`infra/traefik/dynamic/middlewares.yml`), redirection 301 `www → miratoud.com`, métriques internes `:8082/metrics`, RAM `256M`. |
| `web` | `node:22-alpine` 3-stage standalone | `default` | Privé (`mirat-net`) | Next.js 15 App Router + `next-intl` FR/EN + SSR, `output: "standalone"`, `devDependencies` purgées, `npm`/`corepack`/`yarn` supprimés (**~40 Mo économisés**), non-root `nextjs` (`uid 1001`), assets `.webp` (`1,25 Mo`), RAM `768M`. |
| `catalog-api` | `python:3.12-slim-bookworm` 2-stage (`uv`) | `default` | `127.0.0.1:8001` | FastAPI + DuckDB OLAP (`:ro`) + Auth JWKS + `/metrics`, non-root `appuser` (`uid 10001`), RAM `1024M`. |
| `ml-service` | `python:3.12-slim-bookworm` 2-stage (`uv`) | `default` | `127.0.0.1:8002` | FastAPI + 3 moteurs IA (Similarité CSR `85` concepts, Re-ranker natif **`CatBoost_PairLogit` `reranker_model.cbm` `0,83 ms`**, CatBoost/TreeSHAP `529`f, Layering `Smoothed_NPMI` `ROC-AUC 0,6971`), **0 `scikit-learn`**, **0 `shap`**, pruning sûr (conserve `numpy.testing`/`numpy.f2py` requis par `scipy 1.18+`) + **smoke-check build-time `RUN python -c "import app.main"`**, modèles montés `:ro`, RAM `2048M`. |
| `redis` | `redis:7.4-alpine` | `default` | Privé (`mirat-net`) | Cache distribué LRU (`256mb` prod / `128mb` dev, `allkeys-lru`), AOF activé, RAM `384M`. |
| `ml-pipeline` | `python:3.12-slim-bookworm` | `ml` | *(batch offline)* | Médaillon + entraînement + Drift + MLflow (`sqlite:////pipeline/mlflow.db`). Jamais démarré en prod temps réel. |
| `prometheus` | `prom/prometheus:v2.45.0` | `monitoring` | `127.0.0.1:9090` | Scrape interne `traefik:8082`, `catalog-api:8001` et `ml-service:8002` sur `mirat-net` (rétention 30j prod) + 4 alertes SLA, RAM `384M`. |
| `grafana` | `grafana/grafana-oss:10.0.3-ubuntu` | `monitoring` | `127.0.0.1:3001` | Dashboard pré-provisionné 8 panneaux (`mirat-oud-mlops.json`), accès exclusif par **tunnel SSH**, RAM `384M`. |

---

## 2. Sécurité & Durcissement (Conteneurs + Hôte VPS OVH)

- **Utilisateurs non-root** : `appuser` (`uid 10001`) sur Python et `nextjs` (`uid 1001`) sur Node.js.
- **`no-new-privileges:true`** activé sur tous les conteneurs + montage Docker socket en lecture seule (`:ro`) pour Traefik.
- **Scan CVE bloquant avant publication GHCR** : `aquasecurity/trivy-action@v0.36.0` bloque tout push sur `ghcr.io` si une vulnérabilité `CRITICAL` corrigeable est détectée.
- **Isolation réseau stricte** : ports internes liés sur `127.0.0.1` uniquement, `/metrics` jamais routé publiquement, et **pare-feu UFW sur le VPS** n'autorisant `80/443` qu'aux plages IPv4/IPv6 Cloudflare (`infra/vps/setup-ufw-cloudflare.sh`).
- **Durcissement OS (`infra/vps/bootstrap-vps.sh`)** : clé SSH Ed25519 obligatoire (`PermitRootLogin no`, `PasswordAuthentication no`), **Fail2ban** (`backend = systemd`, `banaction = ufw`, mode agressif sur `sshd`), `unattended-upgrades`, et `acme.json` + `.env.prod` en `chmod 600` (strictement exclus de Git).
- **Volumes `:ro` & résilience** : `gold/mirat_oud.duckdb` (`140,26 Mo`) et `models/` montés en lecture seule, `HEALTHCHECK` + `service_healthy`, limites RAM (`256M`–`2048M`) et logs JSON rotatifs (`max-size: 10m`, `max-file: 5`).
- **Pourquoi `python:3.12-slim-bookworm` (Debian glibc) en Python ML vs `node:22-alpine` (musl) sur le web ?** Les wheels `manylinux` de `CatBoost`, `LightGBM`, `DuckDB`, `NumPy` et `SciPy` exigent `glibc` + `libgomp1` ; Alpine (`musl`) forcerait une compilation C++ lente et fragile, alors qu'Alpine est idéal pour Next.js `standalone`.

---

## 3. Commandes Local (Dev) vs Production (VPS OVH)

### Développement local (`docker-compose.yml`)
```bash
cp .env.example .env
docker compose up -d --build
# Avec observabilité Prometheus (:9090) + Grafana (:3001) :
docker compose --profile monitoring up -d
# Exécuter un contrôle qualité ML offline :
docker compose --profile ml run --rm ml-pipeline python scripts/ci_quality_gate.py --with-artifacts
```

### Production VPS OVH (`docker-compose.prod.yml` — images pré-compilées GHCR, zéro build sur le VPS)
```bash
cd /opt/mirat-oud
docker compose -f docker-compose.prod.yml --env-file .env.prod --profile monitoring pull
docker compose -f docker-compose.prod.yml --env-file .env.prod --profile monitoring up -d
docker compose -f docker-compose.prod.yml --env-file .env.prod --profile monitoring ps
```

> Pour la procédure complète de mise en production (clé SSH, DNS Cloudflare, `rsync` DuckDB/modèles et Déploiement Continu SSH), voir [`docs/DEPLOYMENT_OVH_TRAEFIK.md`](./DEPLOYMENT_OVH_TRAEFIK.md).
