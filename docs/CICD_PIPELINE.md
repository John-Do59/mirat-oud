# Pipeline CI/CD GitHub Actions & Déploiement Continu SSH — Mir'at Oud (مِرْآة العُود)

Ce document décrit la chaîne complète d'intégration, de sécurité et de **déploiement continu (CI/CD)** de **Mir'at Oud** (`RNCP37827` — Compétences `C12`, `C13`, `C18`, `C19`).

---

## 1. Architecture des 4 workflows GitHub Actions

| Workflow | Fichier | Déclencheurs | Objectif |
| :--- | :--- | :--- | :--- |
| **CI Qualité, Sécurité & E2E (6 jobs)** | `.github/workflows/ci.yml` | `push` & `pull_request` vers `develop` / `main` | `ruff`, `ci_quality_gate.py`, `pytest --cov` avec seuil plancher (`--cov-fail-under`), `pip-audit`, `npm audit --audit-level=critical`, `tsc --noEmit`, `next build`, **Playwright E2E Desktop & Mobile (`16/16` PASS)**, validation `docker-compose.yml` + `docker-compose.prod.yml` + YAML Traefik/Prometheus/Grafana, build Buildx des 3 images (skip Green IT sur PRs 100 % docs). |
| **Rafraîchissement Data & ML (`C13`)** | `.github/workflows/data-refresh.yml` | **Double cron** : hebdomadaire (`0 4 * * 1`, 4 sources externes sans clé) + mensuel (`0 3 1 * *`, Médaillon complet + Drift + retrain) + `workflow_dispatch` | Ré-ingestion automatisée (`ingest_sources.py`), backup/rollback DuckDB, 24 contrats Gold, PSI/KS drift, ré-entraînement conditionnel et **ouverture automatique de PR de livraison** (`peter-evans/create-pull-request`). |
| **CD Release GHCR, Trivy & Auto-Deploy SSH** | `.github/workflows/cd-release.yml` | `push` sur `main`, tags `v*.*.*`, `workflow_dispatch` | Validation des variables `NEXT_PUBLIC_*` → build multi-stage → **scan bloquant Trivy (`aquasecurity/trivy-action@v0.36.0`, CVE `CRITICAL`)** → publication **GHCR** (`:main`, `:sha-*`, semver) → **déploiement automatique SSH sur VPS OVH (`appleboy/ssh-action@v1.2.5`) avec smoke tests FR/EN + rollback automatique + prune 7j**. |
| **Mises à jour sécurité** | `.github/dependabot.yml` | Hebdomadaire | Veille CVE automatique sur `pip` (3 services), `npm` (`web`), `docker` (4 Dockerfiles) et `github-actions`. |

> **Protection des branches GitHub (`develop` & `main`) :** Branch Protection Rules actives exigeant les **6 checks CI au vert** (`ML Pipeline`, `catalog-api`, `ml-service`, `Web Frontend`, `E2E Playwright`, `Docker & Infra`) et interdisant le `force-push` et la suppression de branche.

---

## 2. Architecture des 6 jobs CI (`.github/workflows/ci.yml`)

```mermaid
flowchart LR
    A["1. ml-pipeline-and-quality-gate\n(ruff + ci_quality_gate.py + pip-audit + pytest-cov)"] --> F["6. docker-and-infra\n(compose dev/prod + Traefik/monitoring YAML\n+ Docker Buildx 3 images)"]
    B["2-3. backend-microservices\n(matrix: catalog-api & ml-service\nruff + pip-audit + pytest-cov floor)"] --> F
    C["4. web-frontend\n(npm ci + npm audit + tsc --noEmit + next build)"] --> E["5. e2e-playwright\n(Desktop + Mobile Chromium\n16/16 parcours critiques FR/EN/SEO)"]
    C --> F
```

---

## 3. Chaîne de Déploiement Continu SSH en Production (`cd-release.yml`)

Chaque merge `develop → main` déclenche automatiquement :

1. **Validation des variables de build (`validate-release-vars`)** : bloque le build si `NEXT_PUBLIC_SUPABASE_URL` ou `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` est vide.
2. **Build, Scan Trivy CRITICAL & Push GHCR (`publish-images`)** :
   - Compile chaque image localement en candidat (`:scan-candidate`) avec smoke-check `import app.main` sur `ml-service`.
   - Exécute **`aquasecurity/trivy-action@v0.36.0`** (`severity: CRITICAL`, `ignore-unfixed: true`, `exit-code: 1`) **avant** tout push sur `ghcr.io`.
   - Publie sur `ghcr.io/john-do59/mirat-oud-{catalog-api,ml-service,web}:main` et `:sha-<commit>`.
3. **Déploiement SSH Automatique sur le VPS OVH (`deploy-production`)** :
   - Utilise une **clé SSH Ed25519 dédiée au robot CD** (`secrets.DEPLOY_SSH_KEY`, distincte de la clé d'administration personnelle) vers `deploy@159.173.85.65:/opt/mirat-oud`.
   - **Snapshot pré-déploiement :** sauvegarde le commit Git courant (`PREV_COMMIT`) et tague les images saines actuelles en `:rollback`.
   - **Sync & Redémarrage :** `git pull --ff-only origin main`, `docker compose -f docker-compose.prod.yml --env-file .env.prod --profile monitoring pull` puis `up -d --remove-orphans` (préserve Prometheus & Grafana sans interruption).
   - **Smoke Tests automatisés bout-en-bout (25 essais × 3 s) :** vérifie simultanément `127.0.0.1:8001/health`, `127.0.0.1:8002/health`, `https://miratoud.com/api/v1/perfumes/featured`, `https://miratoud.com/` (FR) et `https://miratoud.com/en` (EN).
   - **Rollback automatique :** si un seul smoke test échoue, capture les logs, restaure `PREV_COMMIT` et les images `:rollback`, redémarre la version saine précédente et fait échouer le job pour alerter l'équipe.
   - **Hygiène disque NVMe :** `docker image prune -f --filter "until=168h"` supprime les anciennes images inutilisées de plus de 7 jours.

---

## 4. Garde-fous Qualité & Vérification locale avant PR

- **Sur GitHub Actions (runners éphémères, sans binaires lourds) :** `93/93` tests unitaires Python autonomes (`pytest-cov` : `90 %` `ml-service`, `86 %` `catalog-api`), `16/16` tests Playwright E2E Desktop/Mobile, et `11/11` checks `ci_quality_gate.py` (référentiels 55 concepts/PubChem/180 paires, 6 notebooks vidés & syntaxe AST, migrations SQL RLS/RGPD, scan anti-secrets).
- **En local avec artefacts entraînés (`--with-artifacts`, `15/15` PASS) :** vérifie en plus les 24 Data Contracts Gold, `overlap == 0`, `P@1 >= 0,35`, `NDCG@10 >= 0,45`, `Longevity R² >= 0,50` et additivité exacte TreeSHAP `<= 1e-6`.

```bash
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/ci_quality_gate.py --with-artifacts
.venv/bin/pytest services/catalog-api/tests services/ml-service/tests services/ml-pipeline/tests -v
npm --prefix services/web run typecheck && npm --prefix services/web run build
docker compose config --quiet && docker compose -f docker-compose.prod.yml config --quiet
```
